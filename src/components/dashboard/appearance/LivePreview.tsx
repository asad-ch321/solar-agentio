import { Appearance, BUBBLE_PX, FONT_STACKS } from "@/lib/chatbot-config";

type Props = {
  appearance: Appearance;
  isPro: boolean;
  botName: string;
  welcome: string;
};

/**
 * Faithful in-browser preview of the embed widget.
 * Reflects every appearance setting in real time.
 */
export const LivePreview = ({ appearance, isPro, botName, welcome }: Props) => {
  const dark = appearance.theme === "dark";
  const winBg = dark ? "#0f172a" : "#ffffff";
  const winText = dark ? "#e2e8f0" : "#0f172a";
  const inputBorder = dark ? "#334155" : "#e5e7eb";
  const footerBorder = dark ? "#1e293b" : "#f1f5f9";
  const footerColor = dark ? "#64748b" : "#94a3b8";

  const bubbleSize = BUBBLE_PX[appearance.bubble_size];
  const fontStack = FONT_STACKS[appearance.font_family];
  const headerText = appearance.header_text || botName;
  const showBranding = isPro ? appearance.show_branding : true;

  const Avatar = () =>
    appearance.bot_avatar_url ? (
      <img
        src={appearance.bot_avatar_url}
        alt=""
        className="h-6 w-6 flex-shrink-0 rounded-full object-cover"
      />
    ) : null;

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border shadow-lg"
      style={{ background: dark ? "#020617" : "#f1f5f9", fontFamily: fontStack }}
    >
      {/* Window */}
      <div style={{ background: winBg, color: winText }}>
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3"
          style={{ background: appearance.header_bg, color: appearance.header_text_color }}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            {appearance.header_logo_url ? (
              <img
                src={appearance.header_logo_url}
                alt=""
                className="h-7 w-7 flex-shrink-0 rounded-md bg-white/20 object-cover"
              />
            ) : null}
            <span className="truncate text-sm font-semibold">{headerText}</span>
          </div>
          <span className="text-lg leading-none opacity-80">×</span>
        </div>

        {/* Messages */}
        <div
          className="flex flex-col gap-2 p-3"
          style={{ background: appearance.chat_bg, minHeight: 220 }}
        >
          <div className="flex items-end gap-1.5">
            <Avatar />
            <div
              className="max-w-[75%] rounded-2xl rounded-bl-sm px-3 py-2 text-[13px] leading-snug"
              style={{
                background: appearance.bot_bubble_color,
                color: dark ? "#e2e8f0" : "#0f172a",
                border: `1px solid ${dark ? "#334155" : "#e5e7eb"}`,
              }}
            >
              {welcome || "Hi! How can I help you today?"}
            </div>
          </div>
          <div className="flex items-end justify-end gap-1.5">
            <div
              className="max-w-[75%] rounded-2xl rounded-br-sm px-3 py-2 text-[13px] text-white"
              style={{ background: appearance.user_bubble_color }}
            >
              I have a question about pricing
            </div>
          </div>
          <div className="flex items-end gap-1.5">
            <Avatar />
            <div
              className="max-w-[75%] rounded-2xl rounded-bl-sm px-3 py-2 text-[13px] leading-snug"
              style={{
                background: appearance.bot_bubble_color,
                color: dark ? "#e2e8f0" : "#0f172a",
                border: `1px solid ${dark ? "#334155" : "#e5e7eb"}`,
              }}
            >
              Happy to help! What would you like to know?
            </div>
          </div>
        </div>

        {/* Input */}
        <div
          className="flex gap-2 p-3"
          style={{ borderTop: `1px solid ${inputBorder}`, background: winBg }}
        >
          <div
            className="flex-1 rounded-lg px-3 py-2 text-[12px]"
            style={{
              border: `1px solid ${inputBorder}`,
              color: dark ? "#94a3b8" : "#94a3b8",
              background: dark ? "#1e293b" : "#ffffff",
            }}
          >
            Type your message…
          </div>
          <div
            className="rounded-lg px-3 py-2 text-[12px] font-semibold text-white"
            style={{ background: appearance.bubble_color }}
          >
            Send
          </div>
        </div>

        {/* Footer / branding */}
        {showBranding && (
          <div
            className="px-3 py-1.5 text-center text-[10px]"
            style={{
              background: winBg,
              color: footerColor,
              borderTop: `1px solid ${footerBorder}`,
            }}
          >
            Powered by <span className="font-semibold">SolarChatbot AI</span>
          </div>
        )}
      </div>

      {/* Bubble */}
      <div
        className="flex items-center px-4 py-3"
        style={{
          background: dark ? "#020617" : "#f1f5f9",
          justifyContent: appearance.bubble_position === "bottom-left" ? "flex-start" : "flex-end",
        }}
      >
        <div
          className="flex items-center justify-center rounded-full shadow-lg"
          style={{
            width: bubbleSize,
            height: bubbleSize,
            background: appearance.bubble_color,
          }}
        >
          {appearance.bubble_icon_url ? (
            <img
              src={appearance.bubble_icon_url}
              alt=""
              className="h-3/5 w-3/5 rounded-full object-cover"
            />
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              className="h-1/2 w-1/2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
