import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// 1) Paste your Firebase web app config here (Project settings > Your apps > Web app).
const firebaseConfig = {
  apiKey: "AIzaSyBAWA1twFbDxvLmfSuO7zMKR4Mgzn-Ia70",
  authDomain: "feedback-app-20fe1.firebaseapp.com",
  projectId: "feedback-app-20fe1",
  storageBucket: "feedback-app-20fe1.firebasestorage.app",
  messagingSenderId: "359957947194",
  appId: "1:359957947194:web:c77bd0f996fa1fb3aea603"
};


// 2) Each class gets its own link: ?s=go-day3&title=Go%20Day%203
const params = new URLSearchParams(location.search);
const sid = (params.get("s") || "default").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "default";
const title = (params.get("title") || "How was today's session?").slice(0, 80);

const LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];
const KEY = "feedback-submitted:" + sid;
let rating = 0, last = [], filter = 0;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
const $ = (id) => document.getElementById(id);
$("title").textContent = title;
document.title = title;

const buttons = [];
for (let v = 1; v <= 5; v++) {
  const b = el("button", "", "\u2605");
  b.type = "button";
  b.setAttribute("role", "radio");
  b.setAttribute("aria-checked", "false");
  b.setAttribute("aria-label", v + (v === 1 ? " star" : " stars") + ", " + LABELS[v - 1]);
  b.addEventListener("click", () => {
    rating = v;
    buttons.forEach((x, i) => {
      x.classList.toggle("on", i < v);
      x.setAttribute("aria-checked", String(i === v - 1));
    });
    $("hint").textContent = v + " of 5: " + LABELS[v - 1];
    $("send").disabled = false;
  });
  $("stars").appendChild(b);
  buttons.push(b);
}

const fills = {}, nums = {};
for (let s = 5; s >= 1; s--) {
  const row = el("div", "bar"), track = el("div", "track"), fill = el("div", "fill"), n = el("span", "", "0");
  track.appendChild(fill);
  row.append(el("span", "", String(s)), track, n);
  $("bars").appendChild(row);
  fills[s] = fill; nums[s] = n;
}

const chartN = {}, chartB = {};
for (let s = 1; s <= 5; s++) {
  const col = el("div", "col"), n = el("div", "n", "0"), b = el("div", "b");
  col.append(n, b, el("div", "l", s + "\u2605"));
  $("chart").appendChild(col);
  chartN[s] = n; chartB[s] = b;
}

const chips = [];
[0, 5, 4, 3, 2, 1].forEach((v) => {
  const c = el("button", "chip", v === 0 ? "All" : v + "\u2605");
  c.type = "button";
  c.setAttribute("aria-pressed", String(v === filter));
  c.addEventListener("click", () => {
    filter = v;
    chips.forEach((x) => x.el.setAttribute("aria-pressed", String(x.v === filter)));
    render(last);
  });
  $("filters").appendChild(c);
  chips.push({ v, el: c });
});

function ago(d) {
  const sec = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return Math.floor(sec / 60) + " min ago";
  if (sec < 86400) return Math.floor(sec / 3600) + " h ago";
  return d.toLocaleDateString();
}

function render(rows) {
  const count = rows.length;
  const dist = [0, 0, 0, 0, 0];
  let total = 0;
  rows.forEach((r) => { dist[r.rating - 1]++; total += r.rating; });
  $("avg").textContent = count ? (total / count).toFixed(1) : "\u2013";
  $("count").textContent = count === 0 ? "No responses yet" : count + (count === 1 ? " response" : " responses");
  for (let s = 1; s <= 5; s++) {
    nums[s].textContent = dist[s - 1];
    fills[s].style.width = count ? (dist[s - 1] / count * 100) + "%" : "0";
  }
  const max = Math.max(1, ...dist);
  for (let s = 1; s <= 5; s++) {
    chartN[s].textContent = dist[s - 1];
    chartB[s].style.height = Math.round(dist[s - 1] / max * 110) + "px";
  }
  $("chart").setAttribute("aria-label", "Responses by rating: " + dist.map((c, i) => (i + 1) + " star " + c).join(", "));
  const list = $("comments");
  list.textContent = "";
  const withText = rows.filter((r) => r.comment && (!filter || r.rating === filter)).slice(0, 50);
  if (!withText.length) {
    list.appendChild(el("li", "empty", filter ? "No comments with " + filter + (filter === 1 ? " star" : " stars") + " yet." : "No comments yet. Be the first."));
    return;
  }
  withText.forEach((r) => {
    const li = el("li"), meta = el("div", "meta");
    meta.append(el("span", "s", "\u2605".repeat(r.rating)), el("span", "", ago(r.createdAt)));
    li.append(meta, el("p", "", r.comment));
    list.appendChild(li);
  });
}

function showThanks() { $("form").hidden = true; $("thanks").hidden = false; }
try { if (localStorage.getItem(KEY)) showThanks(); } catch (e) { }

if (firebaseConfig.apiKey.startsWith("YOUR_")) {
  $("error").textContent = "Add your Firebase config in index.html to turn this on.";
} else {
  const db = getFirestore(initializeApp(firebaseConfig));
  const col = collection(db, "sessions", sid, "responses");

  onSnapshot(query(col, orderBy("createdAt", "desc")), (snap) => {
    last = snap.docs.map((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      return { rating: x.rating, comment: x.comment || "", createdAt: x.createdAt.toDate() };
    });
    render(last);
  }, () => {
    $("comments").textContent = "";
    $("comments").appendChild(el("li", "empty", "Couldn't load results. Check your connection."));
  });
  setInterval(() => render(last), 60000);

  $("send").addEventListener("click", async () => {
    $("error").textContent = "";
    $("send").disabled = true;
    try {
      await addDoc(col, {
        rating,
        comment: $("comment").value.trim().slice(0, 500),
        createdAt: serverTimestamp()
      });
      try { localStorage.setItem(KEY, "1"); } catch (e) { }
      showThanks();
    } catch (e) {
      $("error").textContent = "Couldn't send. Check your connection and try again.";
      $("send").disabled = false;
    }
  });
}
