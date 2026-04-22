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

  // Defaults; overridden by appearance from bot-config
  var APPEARANCE = {
    primary_color: "#1a3a8f",
    theme: "light",
    position: "bottom-right",
    header_text: "",
  };

  function darken(hex, amt) {
    var c = hex.replace("#", "");
    if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
    var n = parseInt(c, 16);
    var r = Math.max(0, ((n >> 16) & 0xff) - amt);
    var g = Math.max(0, ((n >> 8) & 0xff) - amt);
    var b = Math.max(0, (n & 0xff) - amt);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  var styleEl = document.createElement("style");
  document.head.appendChild(styleEl);

  function applyAppearance() {
    var P = APPEARANCE.primary_color || "#1a3a8f";
    var P_DARK = darken(P, 30);
    var dark = APPEARANCE.theme === "dark";
    var pos = APPEARANCE.position || "bottom-right";
    var posBubble = pos === "bottom-left"
      ? "bottom:20px;left:20px;right:auto"
      : "bottom:20px;right:20px;left:auto";
    var posWin = pos === "bottom-left"
      ? "bottom:92px;left:20px;right:auto"
      : "bottom:92px;right:20px;left:auto";

    var winBg = dark ? "#0f172a" : "#fff";
    var winText = dark ? "#e2e8f0" : "#0f172a";
    var msgsBg = dark ? "#020617" : "#f8fafc";
    var botBg = dark ? "#1e293b" : "#fff";
    var botBorder = dark ? "#334155" : "#e5e7eb";
    var inputBg = dark ? "#1e293b" : "#fff";
    var inputBorder = dark ? "#334155" : "#e5e7eb";
    var footerColor = dark ? "#64748b" : "#94a3b8";
    var footerBorder = dark ? "#1e293b" : "#f1f5f9";
    var leadParaColor = dark ? "#94a3b8" : "#475569";

    var css =
      "#bb-bubble{position:fixed;" + posBubble + ";width:60px;height:60px;border-radius:50%;background:linear-gradient(135deg," + P + "," + P_DARK + ");box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2147483646;border:none;transition:transform .2s}" +
      "#bb-bubble:hover{transform:scale(1.06)}" +
      "#bb-bubble svg{width:28px;height:28px;color:#fff}" +
      "#bb-window{position:fixed;" + posWin + ";width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 120px);background:" + winBg + ";color:" + winText + ";border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.25);z-index:2147483647;display:none;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;border:1px solid " + botBorder + "}" +
      "#bb-window.open{display:flex}" +
      "#bb-header{background:linear-gradient(135deg," + P + "," + P_DARK + ");color:#fff;padding:16px;display:flex;align-items:center;justify-content:space-between}" +
      "#bb-header h3{margin:0;font-size:15px;font-weight:600}" +
      "#bb-close{background:transparent;border:none;color:#fff;cursor:pointer;font-size:20px;line-height:1;padding:4px 8px;border-radius:6px}" +
      "#bb-close:hover{background:rgba(255,255,255,.15)}" +
      "#bb-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:" + msgsBg + "}" +
      ".bb-msg{max-width:80%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.45;word-wrap:break-word;white-space:pre-wrap}" +
      ".bb-bot{background:" + botBg + ";color:" + winText + ";align-self:flex-start;border:1px solid " + botBorder + ";border-bottom-left-radius:4px}" +
      ".bb-user{background:" + P + ";color:#fff;align-self:flex-end;border-bottom-right-radius:4px}" +
      "#bb-lead{padding:16px;background:" + winBg + ";border-bottom:1px solid " + botBorder + "}" +
      "#bb-lead p{margin:0 0 12px;font-size:13px;color:" + leadParaColor + ";line-height:1.4}" +
      "#bb-lead label{display:block;font-size:12px;font-weight:600;color:" + winText + ";margin:8px 0 4px}" +
      "#bb-lead input{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid " + inputBorder + ";background:" + inputBg + ";color:" + winText + ";border-radius:8px;font-size:14px;font-family:inherit;outline:none}" +
      "#bb-lead input:focus{border-color:" + P + "}" +
      "#bb-lead button{margin-top:12px;width:100%;background:" + P + ";color:#fff;border:none;border-radius:10px;padding:10px;font-weight:600;cursor:pointer;font-size:14px}" +
      "#bb-lead button:disabled{opacity:.6;cursor:not-allowed}" +
      "#bb-lead .bb-err{color:#dc2626;font-size:12px;margin-top:6px;min-height:14px}" +
      ".bb-typing{display:inline-flex;gap:4px;padding:4px 0}" +
      ".bb-typing span{width:6px;height:6px;background:#94a3b8;border-radius:50%;animation:bb-bounce 1.2s infinite}" +
      ".bb-typing span:nth-child(2){animation-delay:.15s}.bb-typing span:nth-child(3){animation-delay:.3s}" +
      "@keyframes bb-bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}" +
      "#bb-form{display:flex;gap:8px;padding:12px;border-top:1px solid " + botBorder + ";background:" + winBg + "}" +
      "#bb-input{flex:1;padding:10px 12px;border:1px solid " + inputBorder + ";background:" + inputBg + ";color:" + winText + ";border-radius:10px;font-size:14px;font-family:inherit;outline:none}" +
      "#bb-input:focus{border-color:" + P + "}" +
      "#bb-send{background:" + P + ";color:#fff;border:none;border-radius:10px;padding:0 14px;font-weight:600;cursor:pointer;font-size:14px}" +
      "#bb-send:disabled{opacity:.5;cursor:not-allowed}" +
      "#bb-footer{padding:6px;text-align:center;font-size:11px;color:" + footerColor + ";background:" + winBg + ";border-top:1px solid " + footerBorder + "}" +
      "#bb-footer a{color:" + footerColor + ";text-decoration:none}";
    styleEl.textContent = css;
  }
  applyAppearance();

  // ---------- DOM ----------
  var bubble = document.createElement("button");
  bubble.id = "bb-bubble";
  bubble.setAttribute("aria-label", "Open chat");
  bubble.innerHTML = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>';

  var win = document.createElement("div");
  win.id = "bb-window";
  win.innerHTML =
    '<div id="bb-header"><h3 id="bb-title">Chat</h3><button id="bb-close" aria-label="Close">×</button></div>' +
    '<div id="bb-lead" style="display:none">' +
      '<p>Hi! Please share a few details so we can assist you better.</p>' +
      '<label for="bb-lead-name">Name</label>' +
      '<input id="bb-lead-name" type="text" maxlength="100" autocomplete="name" placeholder="Your name"/>' +
      '<label for="bb-lead-email">Email</label>' +
      '<input id="bb-lead-email" type="email" maxlength="255" autocomplete="email" placeholder="you@example.com"/>' +
      '<label for="bb-lead-phone">Phone <span style="font-weight:400;opacity:.6">(optional)</span></label>' +
      '<input id="bb-lead-phone" type="tel" maxlength="30" autocomplete="tel" placeholder="+1 555 0100"/>' +
      '<div class="bb-err" id="bb-lead-err"></div>' +
      '<button type="button" id="bb-lead-submit">Start chat</button>' +
    '</div>' +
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
  var leadEl = win.querySelector("#bb-lead");
  var leadNameEl = win.querySelector("#bb-lead-name");
  var leadEmailEl = win.querySelector("#bb-lead-email");
  var leadPhoneEl = win.querySelector("#bb-lead-phone");
  var leadErrEl = win.querySelector("#bb-lead-err");
  var leadBtn = win.querySelector("#bb-lead-submit");

  // Persist lead-captured state per bot in localStorage
  var LEAD_KEY = "bb-lead-" + BOT_ID;
  var leadCaptured = false;
  try { leadCaptured = localStorage.getItem(LEAD_KEY) === "1"; } catch (e) {}

  // Track the last unanswered question so we can attach it to a follow-up lead.
  var pendingUnanswered = "";
  var followupMode = false;

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function showChatUI() {
    leadEl.style.display = "none";
    msgsEl.style.display = "flex";
    formEl.style.display = "flex";
  }
  function showLeadUI() {
    leadEl.style.display = "block";
    msgsEl.style.display = "none";
    formEl.style.display = "none";
  }

  leadBtn.addEventListener("click", function () {
    var name = (leadNameEl.value || "").trim();
    var email = (leadEmailEl.value || "").trim();
    var phone = (leadPhoneEl.value || "").trim();
    leadErrEl.textContent = "";
    if (!name) { leadErrEl.textContent = "Please enter your name."; return; }
    if (!EMAIL_RE.test(email)) { leadErrEl.textContent = "Please enter a valid email."; return; }
    leadBtn.disabled = true;
    leadBtn.textContent = "Saving…";
    var payload = { chatbot_id: BOT_ID, name: name, email: email, phone: phone || null };
    if (followupMode && pendingUnanswered) {
      payload.unanswered_question = pendingUnanswered;
      payload.needs_followup = true;
    }
    fetch(SUPABASE_URL + "/functions/v1/lead", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json().then(function (b) { return { status: r.status, body: b }; }); })
      .then(function (res) {
        if (res.status >= 200 && res.status < 300) {
          try { localStorage.setItem(LEAD_KEY, "1"); } catch (e) {}
          leadCaptured = true;
          showChatUI();
          if (followupMode) {
            addMsg("Thanks " + name + "! Our team will reach out to you shortly about your question.", "bot");
            followupMode = false;
            pendingUnanswered = "";
          } else {
            loadGreeting();
          }
          setTimeout(function () { inputEl.focus(); }, 50);
        } else {
          leadErrEl.textContent = (res.body && res.body.error) || "Could not save. Please try again.";
        }
      })
      .catch(function () { leadErrEl.textContent = "Network error. Please try again."; })
      .finally(function () {
        leadBtn.disabled = false;
        leadBtn.textContent = "Start chat";
      });
  });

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
  var greetingLoaded = false;
  function loadGreeting() {
    if (greetingLoaded) return;
    greetingLoaded = true;
    fetch(SUPABASE_URL + "/functions/v1/bot-config?id=" + encodeURIComponent(BOT_ID), {
      headers: AUTH_HEADERS,
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) {
        if (cfg) {
          if (cfg.appearance) {
            APPEARANCE = Object.assign(APPEARANCE, cfg.appearance);
            applyAppearance();
          }
          var headerText = (cfg.appearance && cfg.appearance.header_text) || cfg.name || "Chat";
          titleEl.textContent = headerText;
        }
        addMsg(cfg && cfg.welcome_message ? cfg.welcome_message : "Hi! How can I help?", "bot");
      })
      .catch(function () {
        addMsg("Hi! How can I help?", "bot");
      });
  }

  function open() {
    win.classList.add("open");
    bubble.style.display = "none";
    if (!booted) {
      booted = true;
      // Fetch title up front (works whether or not we capture a lead first)
      fetch(SUPABASE_URL + "/functions/v1/bot-config?id=" + encodeURIComponent(BOT_ID), {
        headers: AUTH_HEADERS,
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (cfg) {
          if (!cfg) return;
          if (cfg.appearance) {
            APPEARANCE = Object.assign(APPEARANCE, cfg.appearance);
            applyAppearance();
          }
          var headerText = (cfg.appearance && cfg.appearance.header_text) || cfg.name;
          if (headerText) titleEl.textContent = headerText;
        })
        .catch(function () {});

      if (leadCaptured) {
        showChatUI();
        loadGreeting();
      } else {
        showLeadUI();
      }
    }
    if (leadCaptured) {
      setTimeout(function () { inputEl.focus(); }, 50);
    } else {
      setTimeout(function () { leadNameEl.focus(); }, 50);
    }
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
          addMsg(res.body.answer || "I'd love to help you better! Let me connect you with our team.", "bot");
          if (res.body.needs_lead) {
            // Switch to follow-up lead capture
            pendingUnanswered = q;
            followupMode = true;
            // Pre-fill nothing; just show the form
            leadErrEl.textContent = "";
            leadBtn.textContent = "Connect with team";
            // Replace the intro text for follow-up mode
            var intro = leadEl.querySelector("p");
            if (intro) intro.textContent = "Share your contact info and our team will follow up.";
            showLeadUI();
            setTimeout(function () { leadNameEl.focus(); }, 50);
          }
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