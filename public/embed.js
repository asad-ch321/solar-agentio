(function () {
  "use strict";
  var script = document.currentScript || (function () {
    var s = document.getElementsByTagName("script");
    return s[s.length - 1];
  })();
  var BOT_ID = script.getAttribute("data-bot-id");
  if (!BOT_ID) {
    console.error("[CrawlBot] data-bot-id is required");
    return;
  }

  var SCRIPT_SRC = script.src || "";
  var ORIGIN = SCRIPT_SRC ? new URL(SCRIPT_SRC).origin : window.location.origin;
  var SUPABASE_URL = "https://lmocaczewncwpamyrdwq.supabase.co";
  var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJsbW9jYWN6ZXduY3dwYW15cmR3cSIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzc2NzU4ODY5LCJleHAiOjIwOTIzMzQ4Njl9.HAnSE-5tSQps9nk5O0AlTTddABYeXEfpikNJjfIbiLw";
  var AUTH_HEADERS = {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": "Bearer " + SUPABASE_ANON_KEY,
  };

  var APPEARANCE = {
    primary_color: "#f97316",
    bubble_color: "#f97316",
    bubble_position: "bottom-right",
    bubble_size: "medium",
    bubble_icon_url: "",
    header_bg: "#f97316",
    header_text_color: "#ffffff",
    header_text: "",
    header_logo_url: "",
    bot_avatar_url: "",
    chat_bg: "#f8fafc",
    user_bubble_color: "#f97316",
    bot_bubble_color: "#ffffff",
    theme: "light",
    font_family: "system",
    show_branding: true,
  };
  var BOT_NAME = "";
  var BUSINESS_NAME = "";
  var PLAN = "free";
  var QUALIFICATION_QUESTIONS = [];
  var BOOKING_ENABLED = false;
  var PERSONA = "residential_solar";
  var qualIdx = -1;
  var qualAnswers = {};
  var bookingMode = null;
  var bookingDraft = {};
  var LEAD_FIELDS = [
    { key: "name", label: "Full Name", enabled: true, required: true },
    { key: "email", label: "Email Address", enabled: true, required: true },
    { key: "phone", label: "Phone Number", enabled: true, required: false },
  ];
  var FONT_STACKS = {
    system: "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
    inter: "'Inter',-apple-system,BlinkMacSystemFont,sans-serif",
    poppins: "'Poppins',-apple-system,BlinkMacSystemFont,sans-serif",
    roboto: "'Roboto',-apple-system,BlinkMacSystemFont,sans-serif",
    playfair: "'Playfair Display',Georgia,serif",
  };
  var BUBBLE_PX = { small: 48, medium: 60, large: 72 };
  var FIELD_PROMPTS = {
    name: function () { return "Before we start, I'd love to know who I'm talking to.\n\nWhat's your name?"; },
    email: function (n) { return "Nice to meet you " + n + "!\n\nWhat's your email address?"; },
    phone: function () { return "And your phone number? (optional — type 'skip' if you'd rather not)"; },
    location: function () { return "Where are you located? (city or country)"; },
    company: function () { return "What company are you with?"; },
    job_title: function () { return "What's your job title?"; },
    website: function () { return "Do you have a website? (paste the URL or type 'skip')"; },
    custom: function () { return "One more quick question — could you share that with me?"; },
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
    var P = APPEARANCE.primary_color || "#f97316";
    var BUB = APPEARANCE.bubble_color || P;
    var USER_BG = APPEARANCE.user_bubble_color || P;
    var BOT_BG = APPEARANCE.bot_bubble_color || "#ffffff";
    var HEADER_BG = APPEARANCE.header_bg || P;
    var HEADER_TXT = APPEARANCE.header_text_color || "#ffffff";
    var CHAT_BG = APPEARANCE.chat_bg || "#f8fafc";
    var FONT = FONT_STACKS[APPEARANCE.font_family] || FONT_STACKS.system;
    var SIZE = BUBBLE_PX[APPEARANCE.bubble_size] || 60;
    var P_DARK = darken(P, 30);
    var BUB_DARK = darken(BUB, 30);
    var dark = APPEARANCE.theme === "dark";
    var pos = APPEARANCE.bubble_position || APPEARANCE.position || "bottom-right";
    var posBubble = pos === "bottom-left"
      ? "bottom:20px;left:20px;right:auto"
      : "bottom:20px;right:20px;left:auto";
    var winOffset = (SIZE + 32) + "px";
    var posWin = pos === "bottom-left"
      ? "bottom:" + winOffset + ";left:20px;right:auto"
      : "bottom:" + winOffset + ";right:20px;left:auto";

    var winBg = dark ? "#0f172a" : "#fff";
    var winText = dark ? "#e2e8f0" : "#0f172a";
    var msgsBg = CHAT_BG;
    var botBg = BOT_BG;
    var botBorder = dark ? "#334155" : "#e5e7eb";
    var inputBg = dark ? "#1e293b" : "#fff";
    var inputBorder = dark ? "#334155" : "#e5e7eb";
    var footerColor = dark ? "#64748b" : "#94a3b8";
    var footerBorder = dark ? "#1e293b" : "#f1f5f9";

    var css =
      "#bb-bubble{position:fixed;" + posBubble + ";width:" + SIZE + "px;height:" + SIZE + "px;border-radius:50%;background:linear-gradient(135deg," + BUB + "," + BUB_DARK + ");box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:2147483646;border:none;transition:transform .2s;overflow:hidden}" +
      "#bb-bubble:hover{transform:scale(1.06)}" +
      "#bb-bubble svg{width:" + Math.round(SIZE * 0.5) + "px;height:" + Math.round(SIZE * 0.5) + "px;color:#fff}" +
      "#bb-bubble img{width:60%;height:60%;border-radius:50%;object-fit:cover}" +
      "#bb-window{position:fixed;" + posWin + ";width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 120px);background:" + winBg + ";color:" + winText + ";border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.25);z-index:2147483647;display:none;flex-direction:column;overflow:hidden;font-family:" + FONT + ";border:1px solid " + botBorder + "}" +
      "#bb-window.open{display:flex}" +
      "#bb-header{background:" + HEADER_BG + ";color:" + HEADER_TXT + ";padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px}" +
      "#bb-header-left{display:flex;align-items:center;gap:10px;overflow:hidden;flex:1}" +
      "#bb-header-logo{width:28px;height:28px;border-radius:6px;object-fit:cover;background:rgba(255,255,255,.2);flex-shrink:0}" +
      "#bb-header h3{margin:0;font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      "#bb-close{background:transparent;border:none;color:" + HEADER_TXT + ";cursor:pointer;font-size:20px;line-height:1;padding:4px 8px;border-radius:6px}" +
      "#bb-close:hover{background:rgba(255,255,255,.15)}" +
      "#bb-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;background:" + msgsBg + "}" +
      ".bb-row{display:flex;align-items:flex-end;gap:6px;max-width:100%}" +
      ".bb-row.user{justify-content:flex-end}" +
      ".bb-avatar{width:24px;height:24px;border-radius:50%;flex-shrink:0;object-fit:cover;background:" + BUB + "}" +
      ".bb-msg{max-width:78%;padding:10px 13px;border-radius:14px;font-size:14px;line-height:1.45;word-wrap:break-word;white-space:pre-wrap}" +
      ".bb-bot{background:" + botBg + ";color:" + winText + ";border:1px solid " + botBorder + ";border-bottom-left-radius:4px}" +
      ".bb-user{background:" + USER_BG + ";color:#fff;border-bottom-right-radius:4px}" +
      ".bb-typing{display:inline-flex;gap:4px;padding:4px 0}" +
      ".bb-typing span{width:6px;height:6px;background:#94a3b8;border-radius:50%;animation:bb-bounce 1.2s infinite}" +
      ".bb-typing span:nth-child(2){animation-delay:.15s}.bb-typing span:nth-child(3){animation-delay:.3s}" +
      "@keyframes bb-bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}" +
      "#bb-form{display:flex;gap:8px;padding:12px;border-top:1px solid " + botBorder + ";background:" + winBg + "}" +
      "#bb-input{flex:1;padding:10px 12px;border:1px solid " + inputBorder + ";background:" + inputBg + ";color:" + winText + ";border-radius:10px;font-size:14px;font-family:inherit;outline:none}" +
      "#bb-input:focus{border-color:" + BUB + "}" +
      "#bb-send{background:" + BUB + ";color:#fff;border:none;border-radius:10px;padding:0 14px;font-weight:600;cursor:pointer;font-size:14px}" +
      "#bb-send:disabled{opacity:.5;cursor:not-allowed}" +
      "#bb-footer{padding:6px;text-align:center;font-size:11px;color:" + footerColor + ";background:" + winBg + ";border-top:1px solid " + footerBorder + "}" +
      "#bb-footer a{color:" + footerColor + ";text-decoration:none}" +
      ".bb-suggestions{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 4px}" +
      ".bb-chip{background:" + (dark ? "#1e293b" : "#fff") + ";color:" + BUB + ";border:1px solid " + BUB + ";padding:6px 10px;border-radius:14px;font-size:12px;cursor:pointer;font-family:inherit;line-height:1.2;transition:background .15s}" +
      ".bb-chip:hover{background:" + BUB + ";color:#fff}" +
      ".bb-sources{font-size:10px;color:" + (dark ? "#94a3b8" : "#64748b") + ";margin:2px 0 0 8px;font-style:italic;line-height:1.3}" +
      ".bb-calc{background:" + (dark ? "#1e293b" : "#f8fafc") + ";border:1px solid " + BUB + ";border-radius:10px;padding:10px;margin:6px 0;font-size:13px}" +
      ".bb-calc label{display:block;font-weight:600;margin-bottom:6px;color:" + winText + "}" +
      ".bb-calc input{width:100%;padding:8px;border:1px solid " + inputBorder + ";background:" + inputBg + ";color:" + winText + ";border-radius:6px;font-size:13px;box-sizing:border-box;font-family:inherit}" +
      ".bb-calc button{margin-top:8px;background:" + BUB + ";color:#fff;border:none;border-radius:6px;padding:8px 12px;font-weight:600;cursor:pointer;font-size:13px;width:100%;font-family:inherit}";
    styleEl.textContent = css;

    // Update bubble icon if a custom one is set
    if (bubble) {
      if (APPEARANCE.bubble_icon_url) {
        bubble.innerHTML = '<img src="' + APPEARANCE.bubble_icon_url + '" alt="Open chat"/>';
      } else if (bubble.querySelector("img")) {
        bubble.innerHTML = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>';
      }
    }

    // Toggle footer (branding) visibility — Free always shows it, Pro can hide
    var footer = document.getElementById("bb-footer");
    if (footer) {
      var showBranding = PLAN === "pro" ? APPEARANCE.show_branding !== false : true;
      footer.style.display = showBranding ? "block" : "none";
    }
  }

  // ---------- DOM ----------
  var bubble = document.createElement("button");
  bubble.id = "bb-bubble";
  bubble.setAttribute("aria-label", "Open chat");
  bubble.innerHTML = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>';

  var win = document.createElement("div");
  win.id = "bb-window";
  win.innerHTML =
    '<div id="bb-header"><div id="bb-header-left"><img id="bb-header-logo" alt="" style="display:none"/><h3 id="bb-title">Chat</h3></div><button id="bb-close" aria-label="Close">×</button></div>' +
    '<div id="bb-msgs"></div>' +
    '<form id="bb-form"><input id="bb-input" placeholder="Type your message…" autocomplete="off" maxlength="1000"/><button id="bb-send" type="submit">Send</button></form>' +
    '<div id="bb-footer">Powered by <a href="' + ORIGIN + '" target="_blank" rel="noopener">CrawlBot AI</a></div>';

  document.body.appendChild(bubble);
  document.body.appendChild(win);
  applyAppearance();

  var msgsEl = win.querySelector("#bb-msgs");
  var titleEl = win.querySelector("#bb-title");
  var formEl = win.querySelector("#bb-form");
  var inputEl = win.querySelector("#bb-input");
  var sendBtn = win.querySelector("#bb-send");

  // ---------- conversational state ----------
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
  var STATE_KEY = "bb-state-" + BOT_ID;
  // stepIdx: -1 = chatting, otherwise index into enabled lead fields
  var stepIdx = 0;
  var collected = {};
  var visitor = { collected: {}, leadSaved: false };
  try {
    var saved = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
    if (saved && typeof saved === "object") {
      visitor = Object.assign(visitor, saved);
      collected = visitor.collected || {};
    }
  } catch (e) {}

  function persist() {
    visitor.collected = collected;
    try { localStorage.setItem(STATE_KEY, JSON.stringify(visitor)); } catch (e) {}
  }

  var history = []; // [{role, content}]

  function cleanName(s) {
    return s.trim().split(/\s+/).map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(" ").slice(0, 100);
  }
  function firstName(s) { return s ? s.split(/\s+/)[0] : ""; }

  function enabledFields() {
    return LEAD_FIELDS.filter(function (f) { return f.enabled; });
  }
  function currentField() {
    var arr = enabledFields();
    return stepIdx >= 0 && stepIdx < arr.length ? arr[stepIdx] : null;
  }
  function setInputAttrs() {
    var f = currentField();
    if (!f) {
      inputEl.placeholder = "Type your message…";
      inputEl.type = "text"; inputEl.autocomplete = "off"; return;
    }
    inputEl.placeholder =
      f.key === "name" ? "Type your name…" :
      f.key === "email" ? "you@example.com" :
      f.key === "phone" ? "+1 555 0100" :
      ("Type your " + (f.label || f.key).toLowerCase() + (f.required ? "" : " (or 'skip')"));
    inputEl.type = f.key === "email" ? "email" : f.key === "phone" ? "tel" : "text";
    inputEl.autocomplete = f.key === "name" ? "name" : f.key === "email" ? "email" : f.key === "phone" ? "tel" : "off";
  }

  function addMsg(text, who) {
    var row = document.createElement("div");
    row.className = "bb-row " + (who === "user" ? "user" : "bot");
    if (who !== "user" && APPEARANCE.bot_avatar_url) {
      var av = document.createElement("img");
      av.className = "bb-avatar"; av.src = APPEARANCE.bot_avatar_url; av.alt = "";
      row.appendChild(av);
    }
    var d = document.createElement("div");
    d.className = "bb-msg " + (who === "user" ? "bb-user" : "bb-bot");
    d.textContent = text;
    row.appendChild(d);
    msgsEl.appendChild(row);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    history.push({ role: who === "user" ? "user" : "assistant", content: text });
    if (history.length > 30) history = history.slice(-30);
    return d;
  }

  function addSources(items) {
    if (!items || !items.length) return;
    var s = document.createElement("div");
    s.className = "bb-sources";
    s.textContent = "Source: " + items.join(", ");
    msgsEl.appendChild(s);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  // ---------- Solar Savings Calculator ----------
  function isSavingsIntent(q) {
    return /\b(saving|save|bill|payback|roi|how much|cost|kwh|electricity|estimate|calculator)\b/i.test(q);
  }
  var calcShown = false;
  function renderCalculator() {
    if (calcShown) return;
    calcShown = true;
    var row = document.createElement("div");
    row.className = "bb-row bot";
    var box = document.createElement("div");
    box.className = "bb-calc";
    box.innerHTML =
      '<label>☀️ Quick Solar Savings Estimate</label>' +
      '<input id="bb-calc-bill" type="number" min="20" placeholder="Avg monthly electricity bill ($)" />' +
      '<input id="bb-calc-rate" type="number" step="0.01" min="0.05" placeholder="Cost per kWh (default 0.15)" style="margin-top:6px" />' +
      '<button id="bb-calc-go" type="button">Calculate my savings</button>';
    row.appendChild(box);
    msgsEl.appendChild(row);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    box.querySelector("#bb-calc-go").addEventListener("click", function () {
      var bill = parseFloat(box.querySelector("#bb-calc-bill").value);
      var rate = parseFloat(box.querySelector("#bb-calc-rate").value) || 0.15;
      if (!bill || bill < 20) {
        addMsg("Please enter a valid monthly bill (at least $20).", "bot");
        return;
      }
      // Simple estimation: solar offsets ~85% of bill, system ~$1000/kW, 5kW typical for $150 bill
      var monthlyKwh = bill / rate;
      var systemKw = Math.max(3, Math.min(15, Math.round(monthlyKwh / 120)));
      var systemCost = systemKw * 1000; // post-incentive ballpark
      var monthlySavings = Math.round(bill * 0.85);
      var yearlySavings = monthlySavings * 12;
      var payback = (systemCost / yearlySavings).toFixed(1);
      var twentyYr = yearlySavings * 20 - systemCost;
      var summary =
        "Based on a $" + bill + "/mo bill:\n" +
        "• Recommended system: ~" + systemKw + " kW\n" +
        "• Estimated monthly savings: ~$" + monthlySavings + "\n" +
        "• Payback period: ~" + payback + " years\n" +
        "• 20-year net savings: ~$" + twentyYr.toLocaleString() + "\n\n" +
        "Want a precise quote? Just say \"book appointment\" 😊";
      box.style.opacity = "0.6";
      box.querySelector("#bb-calc-go").disabled = true;
      addMsg(summary, "bot");
    });
  }
  function addTyping() {
    var row = document.createElement("div");
    row.className = "bb-row bot";
    var d = document.createElement("div");
    d.className = "bb-msg bb-bot";
    d.innerHTML = '<div class="bb-typing"><span></span><span></span><span></span></div>';
    row.appendChild(d);
    msgsEl.appendChild(row);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return row;
  }

  var suggestionsEl = null;
  function clearSuggestions() {
    if (suggestionsEl && suggestionsEl.parentNode) suggestionsEl.parentNode.removeChild(suggestionsEl);
    suggestionsEl = null;
  }
  function renderSuggestions(items) {
    clearSuggestions();
    if (stepIdx !== -1) return; // not in free-chat mode
    suggestionsEl = document.createElement("div");
    suggestionsEl.className = "bb-suggestions";
    items.forEach(function (text) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bb-chip";
      btn.textContent = text;
      btn.addEventListener("click", function () {
        if (sendBtn.disabled) return;
        clearSuggestions();
        addMsg(text, "user");
        handleChat(text);
      });
      suggestionsEl.appendChild(btn);
    });
    // Insert above the form so chips sit just under the conversation.
    formEl.parentNode.insertBefore(suggestionsEl, formEl);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function saveLead(unanswered, needsFollowup) {
    if (!collected.email) return Promise.resolve();
    var extras = {};
    Object.keys(collected).forEach(function (k) {
      if (k !== "name" && k !== "email" && k !== "phone") extras[k] = collected[k];
    });
    return fetch(SUPABASE_URL + "/functions/v1/lead", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify({
        chatbot_id: BOT_ID,
        name: collected.name || "Visitor",
        email: collected.email,
        phone: collected.phone || null,
        extras: extras,
        unanswered_question: unanswered || null,
        needs_followup: !!needsFollowup,
      }),
    })
      .then(function (r) { if (r.ok) { visitor.leadSaved = true; persist(); } })
      .catch(function () {});
  }

  function saveLeadWithQualification() {
    if (!collected.email) return Promise.resolve();
    var extras = {};
    Object.keys(collected).forEach(function (k) {
      if (k !== "name" && k !== "email" && k !== "phone") extras[k] = collected[k];
    });
    return fetch(SUPABASE_URL + "/functions/v1/lead", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify({
        chatbot_id: BOT_ID,
        name: collected.name || "Visitor",
        email: collected.email,
        phone: collected.phone || null,
        extras: extras,
        qualification_answers: qualAnswers,
      }),
    }).catch(function () {});
  }

  function bookAppointment(payload) {
    return fetch(SUPABASE_URL + "/functions/v1/appointment", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify(Object.assign({ chatbot_id: BOT_ID }, payload)),
    }).then(function (r) {
      return r.json().then(function (body) { return { status: r.status, body: body }; });
    });
  }

  function greetingText() {
    var head = "Hi there! 👋 Welcome" + (BUSINESS_NAME ? " to " + BUSINESS_NAME : "") + "!";
    var arr = enabledFields();
    if (arr.length === 0) return head + "\n\nHow can I help you today?";
    var first = arr[0];
    return head + "\n\n" + (FIELD_PROMPTS[first.key] || FIELD_PROMPTS.custom)("");
  }

  var booted = false;
  function loadConfigAndStart() {
    fetch(SUPABASE_URL + "/functions/v1/bot-config?id=" + encodeURIComponent(BOT_ID), {
      headers: AUTH_HEADERS,
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) {
        if (cfg) {
          if (cfg.appearance) {
            APPEARANCE = Object.assign(APPEARANCE, cfg.appearance);
          }
          if (cfg.lead_fields && cfg.lead_fields.length) LEAD_FIELDS = cfg.lead_fields;
          if (cfg.plan) PLAN = cfg.plan;
        if (Array.isArray(cfg.qualification_questions)) {
          QUALIFICATION_QUESTIONS = cfg.qualification_questions.filter(function (q) {
            return typeof q === "string" && q.trim().length > 0;
          });
        }
        BOOKING_ENABLED = !!cfg.booking_enabled;
          if (cfg.persona) PERSONA = cfg.persona;
          BOT_NAME = cfg.name || "";
          BUSINESS_NAME = cfg.business_name || cfg.name || "";
          var headerText = (cfg.appearance && cfg.appearance.header_text) || cfg.name || "Chat";
          titleEl.textContent = headerText;
          var logoEl = document.getElementById("bb-header-logo");
          if (logoEl && APPEARANCE.header_logo_url) {
            logoEl.src = APPEARANCE.header_logo_url;
            logoEl.style.display = "block";
          }
          applyAppearance();
        }
        // Resume if we already have everything required
        var allRequiredOk = enabledFields().every(function (f) {
          if (!f.required) return true;
          var key = f.key === "custom" ? (f.custom_id || f.label) : f.key;
          return !!collected[key];
        });
        if (allRequiredOk && collected.email) {
          stepIdx = -1;
          addMsg("Welcome back" + (collected.name ? ", " + firstName(collected.name) : "") + "! 👋 How can I help you today?", "bot");
        } else {
          stepIdx = enabledFields().length === 0 ? -1 : 0;
          addMsg(greetingText(), "bot");
        }
        setInputAttrs();
      })
      .catch(function () {
        addMsg(greetingText(), "bot");
        setInputAttrs();
      });
  }

  function open() {
    win.classList.add("open");
    bubble.style.display = "none";
    if (!booted) {
      booted = true;
      loadConfigAndStart();
    }
    setTimeout(function () { inputEl.focus(); }, 50);
  }
  function close() {
    win.classList.remove("open");
    bubble.style.display = "flex";
  }
  bubble.addEventListener("click", open);
  win.querySelector("#bb-close").addEventListener("click", close);

  function askNext() {
    var arr = enabledFields();
    if (stepIdx >= arr.length) {
      sendBtn.disabled = true;
      saveLead().finally(function () {
        sendBtn.disabled = false;
        if (QUALIFICATION_QUESTIONS.length > 0 && Object.keys(qualAnswers).length === 0) {
          stepIdx = -1;
          qualIdx = 0;
          addMsg(QUALIFICATION_QUESTIONS[0], "bot");
          inputEl.placeholder = "Type your answer…";
          inputEl.type = "text";
          inputEl.focus();
        } else {
          var name = collected.name ? ", " + firstName(collected.name) : "";
          var msg = "Perfect! How can I help you today" + name + "? 😊";
          if (BOOKING_ENABLED) msg += "\n\nWant to book a free consultation? Just type \"book appointment\" anytime.";
          addMsg(msg, "bot");
          stepIdx = -1;
          setInputAttrs();
          inputEl.focus();
        }
      });
      return;
    }
    var f = arr[stepIdx];
    var fn = FIELD_PROMPTS[f.key] || FIELD_PROMPTS.custom;
    addMsg(fn(firstName(collected.name || "")), "bot");
    setInputAttrs();
  }

  function handleIntake(text) {
    var f = currentField(); if (!f) return;
    var val = text.trim();
    var isSkip = /^(skip|no|n\/a)$/i.test(val);
    if (!val || (isSkip && f.required)) {
      addMsg("That's required to continue — could you share your " + f.label.toLowerCase() + "?", "bot");
      return;
    }
    if (f.key === "name") {
      var n = cleanName(val);
      if (n.length < 2) { addMsg("Could you share your name so I know what to call you? 😊", "bot"); return; }
      collected.name = n; persist(); stepIdx++; askNext(); return;
    }
    if (f.key === "email") {
      var e = val.toLowerCase();
      if (!EMAIL_RE.test(e)) { addMsg("Hmm, that doesn't look like a valid email. Could you double-check it?", "bot"); return; }
      collected.email = e; persist(); stepIdx++; askNext(); return;
    }
    var key = f.key === "custom" ? (f.custom_id || f.label) : f.key;
    collected[key] = isSkip && !f.required ? "" : val.slice(0, 200);
    persist();
    stepIdx++; askNext();
  }

  function handleChat(q) {
    sendBtn.disabled = true;
    clearSuggestions();
    var typing = addTyping();
    var payloadHistory = history.slice(0, -1).map(function (m) {
      return { role: m.role, content: m.content };
    });
    fetch(SUPABASE_URL + "/functions/v1/chat", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, AUTH_HEADERS),
      body: JSON.stringify({
        chatbot_id: BOT_ID,
        question: q,
        history: payloadHistory,
        visitor: { name: visitor.name, email: visitor.email },
      }),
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
          addMsg(res.body.answer || "Let me connect you with our team.", "bot");
          if (Array.isArray(res.body.sources) && res.body.sources.length > 0) {
            addSources(res.body.sources);
          }
          if (res.body.needs_followup) {
            saveLead(q, true);
          }
          if (Array.isArray(res.body.suggestions) && res.body.suggestions.length > 0) {
            renderSuggestions(res.body.suggestions);
          }
          // Trigger inline calculator on savings-related questions (residential persona only).
          if (PERSONA !== "support" && isSavingsIntent(q)) {
            renderCalculator();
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
  }

  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = inputEl.value.trim();
    if (!q || sendBtn.disabled) return;
    addMsg(q, "user");
    inputEl.value = "";
    if (qualIdx >= 0) {
      qualAnswers[QUALIFICATION_QUESTIONS[qualIdx]] = q.slice(0, 500);
      qualIdx++;
      if (qualIdx >= QUALIFICATION_QUESTIONS.length) {
        saveLeadWithQualification().finally(function () {
          qualIdx = -1;
          var name = collected.name ? ", " + firstName(collected.name) : "";
          var msg = "Perfect! How can I help you today" + name + "? 😊";
          if (BOOKING_ENABLED) msg += "\n\nWant to book a free consultation? Just type \"book appointment\" anytime.";
          addMsg(msg, "bot");
          setInputAttrs();
        });
      } else {
        addMsg(QUALIFICATION_QUESTIONS[qualIdx], "bot");
      }
      return;
    }
    if (bookingMode === "datetime") {
      var d = new Date(q);
      if (isNaN(d.getTime()) || d < new Date()) {
        addMsg("Hmm, I couldn't read that as a future date. Try \"May 10 2026 3pm\".", "bot");
        return;
      }
      bookingDraft.requested_at = d.toISOString();
      bookingMode = "notes";
      addMsg("Great — I have you down for " + d.toLocaleString() + ".\n\nAny notes for the team? (or type \"skip\")", "bot");
      return;
    }
    if (bookingMode === "notes") {
      if (!/^skip$/i.test(q)) bookingDraft.notes = q.slice(0, 500);
      sendBtn.disabled = true;
      addMsg("Booking your appointment…", "bot");
      bookAppointment({
        name: collected.name || "Visitor",
        email: collected.email,
        phone: collected.phone || null,
        requested_at: bookingDraft.requested_at,
        notes: bookingDraft.notes || null,
      }).then(function (res) {
        sendBtn.disabled = false;
        bookingMode = null;
        bookingDraft = {};
        if (res.status === 200) addMsg("✅ All set! Your appointment is booked. We'll be in touch shortly to confirm.", "bot");
        else addMsg("Sorry — couldn't book that right now. Our team will reach out instead.", "bot");
      }).catch(function () {
        sendBtn.disabled = false;
        bookingMode = null;
        addMsg("Network error. Please try again later.", "bot");
      });
      return;
    }
    if (BOOKING_ENABLED && stepIdx === -1 && /\b(book|schedule|appointment|consultation|meeting)\b/i.test(q)) {
      if (!collected.email) {
        addMsg("Sure! I'll need your contact info first. Let's start with your name.", "bot");
        stepIdx = 0;
        setInputAttrs();
        return;
      }
      bookingMode = "datetime";
      bookingDraft = {};
      addMsg("I'd love to set that up! 📅\n\nWhat date and time works for you? (e.g. \"May 10 2026 3pm\")", "bot");
      return;
    }
    if (stepIdx === -1) handleChat(q);
    else handleIntake(q);
  });
})();
