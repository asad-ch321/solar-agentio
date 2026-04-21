(function () {
  "use strict";
  var script = document.currentScript || (function () {
    var s = document.getElementsByTagName("script");
    return s[s.length - 1];
  })();
  var BOT_ID = script.getAttribute("data-bot-id");
  if (!BOT_ID) {
    console.error("[BotBuilder] data-bot-id is required");
    return;
  }

  // Detect API base from script src
  var SCRIPT_SRC = script.src || "";
  var ORIGIN = SCRIPT_SRC ? new URL(SCRIPT_SRC).origin : window.location.origin;
  var SUPABASE_URL = "https://lmocaczewncwpamyrdwq.supabase.co";
  var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxtb2NhY3pld25jd3BhbXlyZHdxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3NTg4NjksImV4cCI6MjA5MjMzNDg2OX0.HAnSE-5tSQps9nk5O0AlTTddABYeXEfpikNJjfIbiLw";
  var AUTH_HEADERS = {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": "Bearer " + SUPABASE_ANON_KEY,
  };

  var PRIMARY = "#1a3a8f";
  var PRIMARY_DARK = "#13286b";

  // ---------- Styles ----------
  var css =
    "#bb-bubble{position:fixed;bottom:20px;right:20px;width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg," + PRIMARY + "," + PRIMARY_DARK + ");box-shadow:0 8px 24px rgba(26,58,143,.35);cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2147483646;border:none;transition:transform .2s}" +
    "#bb-bubble:hover{transform:scale(1.06)}" +
    "#bb-bubble svg{width:28px;height:28px;color:#fff}" +
    "#bb-window{position:fixed;bottom:92px;right:20px;width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 120px);background:#fff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.18);z-index:2147483647;display:none;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;border:1px solid #e5e7eb}" +
    "#bb-window.open{display:flex}" +
    "#bb-header{background:linear-gradient(135deg," + PRIMARY + "," + PRIMARY_DARK + ");color:#fff;padding:16px;display:flex;align-items:center;justify-content:space-between}" +
    "#bb-header h3{margin:0;font-size:15px;font-weight:600}" +
    "#bb-close{background:transparent;border:none;color:#fff;cursor:pointer;font-size:20px;line-height:1;padding:4px 8px;border-radius:6px}" +
    "#bb-close:hover{background:rgba(255,255,255,.15)}" +
    "#bb-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:#f8fafc}" +
    ".bb-msg{max-width:80%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.45;word-wrap:break-word;white-space:pre-wrap}" +
    ".bb-bot{background:#fff;color:#0f172a;align-self:flex-start;border:1px solid #e5e7eb;border-bottom-left-radius:4px}" +
    ".bb-user{background:" + PRIMARY + ";color:#fff;align-self:flex-end;border-bottom-right-radius:4px}" +
    ".bb-typing{display:inline-flex;gap:4px;padding:4px 0}" +
    ".bb-typing span{width:6px;height:6px;background:#94a3b8;border-radius:50%;animation:bb-bounce 1.2s infinite}" +
    ".bb-typing span:nth-child(2){animation-delay:.15s}.bb-typing span:nth-child(3){animation-delay:.3s}" +
    "@keyframes bb-bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}" +
    "#bb-form{display:flex;gap:8px;padding:12px;border-top:1px solid #e5e7eb;background:#fff}" +
    "#bb-input{flex:1;padding:10px 12px;border:1px solid #e5e7eb;border-radius:10px;font-size:14px;font-family:inherit;outline:none}" +
    "#bb-input:focus{border-color:" + PRIMARY + "}" +
    "#bb-send{background:" + PRIMARY + ";color:#fff;border:none;border-radius:10px;padding:0 14px;font-weight:600;cursor:pointer;font-size:14px}" +
    "#bb-send:disabled{opacity:.5;cursor:not-allowed}" +
    "#bb-footer{padding:6px;text-align:center;font-size:11px;color:#94a3b8;background:#fff;border-top:1px solid #f1f5f9}" +
    "#bb-footer a{color:#64748b;text-decoration:none}";

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  // ---------- DOM ----------
  var bubble = document.createElement("button");
  bubble.id = "bb-bubble";
  bubble.setAttribute("aria-label", "Open chat");
  bubble.innerHTML = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>';

  var win = document.createElement("div");
  win.id = "bb-window";
  win.innerHTML =
    '<div id="bb-header"><h3 id="bb-title">Chat</h3><button id="bb-close" aria-label="Close">×</button></div>' +
    '<div id="bb-msgs"></div>' +
    '<form id="bb-form"><input id="bb-input" placeholder="Type a message…" autocomplete="off" maxlength="1000"/><button id="bb-send" type="submit">Send</button></form>' +
    '<div id="bb-footer">Powered by <a href="' + ORIGIN + '" target="_blank" rel="noopener">BotBuilder AI</a></div>';

  document.body.appendChild(bubble);
  document.body.appendChild(win);

  var msgsEl = win.querySelector("#bb-msgs");
  var titleEl = win.querySelector("#bb-title");
  var formEl = win.querySelector("#bb-form");
  var inputEl = win.querySelector("#bb-input");
  var sendBtn = win.querySelector("#bb-send");

  function addMsg(text, who) {
    var d = document.createElement("div");
    d.className = "bb-msg " + (who === "user" ? "bb-user" : "bb-bot");
    d.textContent = text;
    msgsEl.appendChild(d);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return d;
  }
  function addTyping() {
    var d = document.createElement("div");
    d.className = "bb-msg bb-bot";
    d.innerHTML = '<div class="bb-typing"><span></span><span></span><span></span></div>';
    msgsEl.appendChild(d);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return d;
  }

  var booted = false;
  function open() {
    win.classList.add("open");
    bubble.style.display = "none";
    if (!booted) {
      booted = true;
      // Fetch bot config for greeting + title
      fetch(SUPABASE_URL + "/functions/v1/bot-config?id=" + encodeURIComponent(BOT_ID), {
        headers: AUTH_HEADERS,
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (cfg) {
          if (cfg && cfg.name) titleEl.textContent = cfg.name;
          addMsg(cfg && cfg.welcome_message ? cfg.welcome_message : "Hi! How can I help?", "bot");
        })
        .catch(function () {
          addMsg("Hi! How can I help?", "bot");
        });
    }
    setTimeout(function () { inputEl.focus(); }, 50);
  }
  function close() {
    win.classList.remove("open");
    bubble.style.display = "flex";
  }

  bubble.addEventListener("click", open);
  win.querySelector("#bb-close").addEventListener("click", close);

  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = inputEl.value.trim();
    if (!q || sendBtn.disabled) return;
    addMsg(q, "user");
    inputEl.value = "";
    sendBtn.disabled = true;
    var typing = addTyping();

    fetch(SUPABASE_URL + "/functions/v1/chat", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify({ chatbot_id: BOT_ID, question: q }),
    })
      .then(function (r) {
        return r.json().then(function (body) { return { status: r.status, body: body }; });
      })
      .then(function (res) {
        typing.remove();
        if (res.status === 402) {
          addMsg("This chatbot has reached its monthly message limit. Please try again later.", "bot");
        } else if (res.status === 429) {
          addMsg("Too many requests right now. Please try again in a moment.", "bot");
        } else if (!res.body || res.body.error) {
          addMsg(res.body && res.body.message ? res.body.message : "Sorry, something went wrong.", "bot");
        } else {
          addMsg(res.body.answer || "I'm sorry, I don't have information about that.", "bot");
        }
      })
      .catch(function () {
        typing.remove();
        addMsg("Network error. Please try again.", "bot");
      })
      .finally(function () {
        sendBtn.disabled = false;
        inputEl.focus();
      });
  });
})();