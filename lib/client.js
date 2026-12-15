/**
 * dsh-plugin-opencode-usage:OpenCode Go 用量悬浮面板(Client 半,浏览器 bundle)。
 *
 * 注册 `shell.overlay` 列表槽位(id="opencode-usage"),入口按钮悬浮在
 * 整个会话窗口的左下角(会话中心列底部),与输入框、侧边栏插件入口完全分离。
 * 点击后弹出固定悬浮面板,展示订阅套餐的滚动 / 每周 / 每月:总额度、已用、
 * 剩余、使用百分比与重置时间;面板打开期间每 60s 自动刷新。
 *
 * 纯 JS + React.createElement,与 team-studio 的 client bundle 同构,无构建步骤。
 * @module dsh-plugin-opencode-usage/client
 */

window.__ModuleLoader__.load({
  id: "dsh-plugin-opencode-usage",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    var React = require("react");

    var NS = "opencodeUsage";
    var inject = ["slots", "locale"];

    var REFRESH_MS = 60_000;
    var STATS_URL = "/plugins/opencode-usage/stats";
    var POSITION_KEY = "dsh-plugin-opencode-usage:position";
    var CORNERS = ["bottom-left", "bottom-right", "top-right", "top-left"];

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function loadPosition() {
      try {
        var raw = window.localStorage.getItem(POSITION_KEY);
        if (raw) {
          var saved = JSON.parse(raw);
          if (saved && saved.kind === "corner" && CORNERS.indexOf(saved.corner) !== -1) {
            return { kind: "corner", corner: saved.corner };
          }
          if (
            saved &&
            saved.kind === "custom" &&
            Number.isFinite(saved.left) &&
            Number.isFinite(saved.bottom)
          ) {
            return { kind: "custom", left: saved.left, bottom: saved.bottom };
          }
        }
      } catch (_error) {
        // localStorage may be unavailable or contain stale data.
      }
      return { kind: "corner", corner: "bottom-left" };
    }

    function savePosition(position) {
      try {
        window.localStorage.setItem(POSITION_KEY, JSON.stringify(position));
      } catch (_error) {
        // Positioning still works for this session without persistence.
      }
    }

    var CSS = [
      ".ou_layer{z-index:2;pointer-events:auto;align-items:center;min-width:0;display:inline-flex;position:absolute;bottom:16px;left:12px}",
      ".ou_footerButtons{align-items:center;min-width:0;display:inline-flex}",
      ".ou_badge{height:32px;color:var(--dsw-alias-label-secondary);cursor:pointer;background:var(--dsw-alias-button-ghost-active-fill);border:none;border-radius:999px;align-items:center;gap:6px;padding:0 10px;font-family:inherit;font-size:13px;font-weight:500;line-height:20px;display:inline-flex;overflow:hidden;touch-action:none;user-select:none}",
      ".ou_badge:hover{background:var(--dsw-alias-interactive-bg-hover-solid);color:var(--dsw-alias-label-primary)}",
      ".ou_badge[data-open=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
      ".ou_badgeIcon{color:var(--dsw-alias-state-business-primary);flex:none;justify-content:center;align-items:center;display:inline-flex}",
      ".ou_badgeLabel{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}",
      ".ou_badgeMeta{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;flex:none;margin-left:2px;font-size:11px;line-height:16px}",
      ".ou_panel{z-index:35;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);width:min(392px,calc(100vw - 24px));max-height:min(74vh,640px);box-shadow:var(--dsw-shadow-lv2);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);border-radius:14px;flex-direction:column;display:flex;position:fixed;bottom:128px;left:12px;overflow:hidden;transition:left var(--ds-transition-duration-slow) var(--ds-ease-in-out),bottom var(--ds-transition-duration-slow) var(--ds-ease-in-out),width var(--ds-transition-duration-slow) var(--ds-ease-in-out)}",
      ".ou_header{box-sizing:border-box;border-bottom:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);flex:none;justify-content:space-between;align-items:center;min-height:46px;padding:10px 12px;display:flex}",
      ".ou_title{min-width:0;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:600;line-height:20px}",
      ".ou_subtitle{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;font-size:11px;line-height:16px}",
      ".ou_headerActions{flex:none;align-items:center;gap:2px;display:inline-flex}",
      ".ou_position{height:28px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:none;border-radius:999px;padding:0 8px;font:inherit;font-size:12px;line-height:18px;justify-content:center;align-items:center;display:inline-flex}",
      ".ou_position:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}",
      ".ou_close{width:28px;height:28px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:none;border-radius:999px;justify-content:center;align-items:center;padding:0;display:inline-flex}",
      ".ou_close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}",
      ".ou_body{flex:1;min-height:0;padding:12px;overflow-y:auto}",
      ".ou_cards{flex-direction:column;gap:10px;display:flex}",
      ".ou_card{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px;padding:12px}",
      ".ou_cardHead{justify-content:space-between;align-items:baseline;gap:10px;display:flex}",
      ".ou_cardTitle{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:600;line-height:20px}",
      ".ou_cardWindow{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}",
      ".ou_remaining{color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code);font-variant-numeric:tabular-nums;font-size:26px;font-weight:600;line-height:34px;margin-top:6px}",
      ".ou_remainingUnit{color:var(--dsw-alias-label-tertiary);margin-left:6px;font-size:12px;font-weight:400}",
      ".ou_usedLine{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;font-size:12px;line-height:18px;margin-top:2px}",
      ".ou_progress{background:var(--dsw-alias-bg-layer-1);height:8px;border-radius:999px;margin-top:10px;overflow:hidden}",
      ".ou_progressFill{height:100%;width:0;background:var(--dsw-alias-state-business-primary);border-radius:999px}",
      ".ou_progressFill[data-level=warn]{background:var(--dsw-alias-state-warn-primary)}",
      ".ou_progressFill[data-level=danger]{background:var(--dsw-alias-state-error-primary)}",
      ".ou_reset{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;font-size:11px;line-height:16px;margin-top:8px}",
      ".ou_limited{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-label);border-radius:6px;align-self:flex-start;padding:1px 7px;font-size:11px;line-height:18px;margin-top:8px}",
      ".ou_status{color:var(--dsw-alias-label-tertiary);margin:0;font-size:13px;line-height:20px}",
      ".ou_failure{color:var(--dsw-alias-state-error-primary);flex-direction:column;align-items:flex-start;gap:8px;display:flex}",
      ".ou_failure p{margin:0;font-size:13px;line-height:20px}",
      ".ou_failure button{border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer;background:0 0;border-radius:6px;padding:4px 10px}",
      "@media (prefers-reduced-motion:no-preference){.ou_progressFill{transition:width .2s var(--ds-ease-in-out)}}",
      "@media (prefers-reduced-motion:reduce){.ou_progressFill{transition:none}}",
    ].join("");

    var TAG_ID = "dsh-plugin-opencode-usage/OpenCodeUsagePanel.css";
    if (typeof document !== "undefined") {
      var styleTag = document.querySelector('style[data-plugin-css="' + TAG_ID + '"]');
      if (styleTag === null) {
        styleTag = document.createElement("style");
        styleTag.dataset.plugin = "dsh-plugin-opencode-usage";
        styleTag.dataset.pluginCss = TAG_ID;
        document.head.appendChild(styleTag);
      }
      if (styleTag.textContent !== CSS) styleTag.textContent = CSS;
    }

    var numberFormat = new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 1,
    });

    function formatPercent(value) {
      return numberFormat.format(Number(value) || 0) + "%";
    }

    function formatTime(value) {
      var date = new Date(value);
      // A malformed resetsAt would otherwise render "NaN-NaN NaN:NaN".
      if (Number.isNaN(date.getTime())) return "—";
      return (
        String(date.getMonth() + 1).padStart(2, "0") +
        "-" +
        String(date.getDate()).padStart(2, "0") +
        " " +
        String(date.getHours()).padStart(2, "0") +
        ":" +
        String(date.getMinutes()).padStart(2, "0")
      );
    }

    function progressLevel(period) {
      if (period.percent >= 100) return "danger";
      if (period.percent >= 80) return "warn";
      return "ok";
    }

    function UsageIcon() {
      return React.createElement(
        "svg",
        {
          viewBox: "0 0 16 16",
          width: 16,
          height: 16,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          "aria-hidden": "true",
        },
        React.createElement("path", {
          d: "M2.5 13.5v-3M6.5 13.5v-6M10.5 13.5v-8M14 13.5v-4",
          strokeLinecap: "round",
        }),
      );
    }

    function CloseIcon() {
      return React.createElement(
        "svg",
        {
          viewBox: "0 0 16 16",
          width: 14,
          height: 14,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          "aria-hidden": "true",
        },
        React.createElement("path", { d: "M4 4l8 8M12 4l-8 8", strokeLinecap: "round" }),
      );
    }

    function PeriodCard(props) {
      var period = props.period;
      var t = props.t;
      var level = progressLevel(period);
      return React.createElement(
        "section",
        { className: "ou_card", "data-period": period.key },
        React.createElement(
          "div",
          { className: "ou_cardHead" },
          React.createElement("span", { className: "ou_cardTitle" }, t(period.key + "Title")),
          React.createElement(
            "span",
            { className: "ou_cardWindow" },
            t(period.key + "Window"),
          ),
        ),
        React.createElement(
          "div",
          { className: "ou_remaining" },
          formatPercent(period.percent),
          React.createElement("span", { className: "ou_remainingUnit" }, t("usedPercent")),
        ),
        React.createElement(
          "div",
          { className: "ou_usedLine" },
          t("usedRemaining", {
            used: formatPercent(period.percent),
            remaining: formatPercent(period.remainingPercent),
          }),
        ),
        React.createElement(
          "div",
          {
            className: "ou_progress",
            role: "progressbar",
            "aria-label": t(period.key + "Title"),
            "aria-valuenow": String(Math.max(0, Math.min(100, period.percent))),
            "aria-valuemin": "0",
            "aria-valuemax": "100",
          },
          React.createElement("div", {
            className: "ou_progressFill",
            "data-level": level,
            style: { width: String(Math.max(0, Math.min(100, period.percent))) + "%" },
          }),
        ),
        period.resetsAt
          ? React.createElement(
              "div",
              { className: "ou_reset" },
              t("resetsAt", { time: formatTime(period.resetsAt) }),
            )
          : null,
        period.percent >= 100
          ? React.createElement("div", { className: "ou_limited" }, t("limitReached"))
          : null,
      );
    }

    function OpenCodeUsagePanel(props) {
      // `t` 由槽位的 locale 描述符提供(0.2.x 的 standard seat);极端情况下缺失时
      // 退回 key,宁可显示 key 也不让整个入口因 TypeError 被错误边界吞掉。
      var t = typeof props.t === "function" ? props.t : function (key) { return key; };
      var panelId = React.useId();
      var rootRef = React.useRef(null);
      var triggerRef = React.useRef(null);
      var closeRef = React.useRef(null);
      var wasOpenRef = React.useRef(false);
      var openState = React.useState(false);
      var open = openState[0];
      var setOpen = openState[1];
      var requestState = React.useState(0);
      var request = requestState[0];
      var setRequest = requestState[1];
      var stateState = React.useState({ status: "idle" });
      var state = stateState[0];
      var setState = stateState[1];
      var placementState = React.useState(null);
      var placement = placementState[0];
      var setPlacement = placementState[1];
      var positionState = React.useState(loadPosition);
      var position = positionState[0];
      var setPosition = positionState[1];
      var suppressClickRef = React.useRef(false);

      var PANEL_MAX_WIDTH = 392;
      var VIEWPORT_GAP = 12;
      var BUTTON_BOTTOM = 16;
      var BUTTON_HEIGHT = 32;
      var BUTTON_GAP = 12;

      /** slot outlet 是 display:contents 包装,沿祖先找到 AppFrame 的 shell.overlay 层。 */
      function findOverlayLayer() {
        var node = rootRef.current ? rootRef.current.parentElement : null;
        while (node && node !== document.documentElement) {
          if (node.getAttribute && node.getAttribute("data-shell-overlay") !== null) return node;
          node = node.parentElement;
        }
        return null;
      }

      /** shell.overlay 的父节点是 AppFrame。会话中心列优先用 main 槽位出口的父节点
       *  定位(0.2.1 起的稳定锚点);拿不到再回退到 0.2.0 及更早的固定子节点位置。 */
      function findCenterColumn() {
        var layer = findOverlayLayer();
        var frame = layer ? layer.parentElement : null;
        if (!frame) return null;
        if (typeof frame.querySelector === "function") {
          var mainOutlet = frame.querySelector('[data-slot="main"]');
          if (mainOutlet && mainOutlet.parentElement) return mainOutlet.parentElement;
        }
        if (!frame.children || frame.children.length < 2) return null;
        return frame.children[1];
      }

      function visibleRect(element) {
        if (!element || typeof element.getBoundingClientRect !== "function") return null;
        var rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 ? rect : null;
      }

      /** 顶部功能栏:会话根节点里的 header 带 data-window-drag。 */
      function findTopBarElement(center) {
        if (!center || typeof center.querySelector !== "function") return null;
        var header = center.querySelector("header[data-window-drag]");
        if (visibleRect(header)) return header;
        if (typeof center.querySelectorAll === "function") {
          var headers = center.querySelectorAll("header[data-window-drag]");
          for (var i = 0; i < headers.length; i += 1) {
            if (visibleRect(headers[i])) return headers[i];
          }
        }
        return null;
      }

      function findTopBar(center) {
        return visibleRect(findTopBarElement(center));
      }

      /** 输入框卡片:0.2.1 起带 data-composer-card;composer 区域整体带 data-composer-seat。 */
      function findComposerCard() {
        if (typeof document.querySelector !== "function") return null;
        return visibleRect(document.querySelector("[data-composer-card]"));
      }

      function findComposerBounds() {
        var card = findComposerCard();
        var seat =
          typeof document.querySelector === "function"
            ? visibleRect(document.querySelector("[data-composer-seat]"))
            : null;
        if (!card && !seat) return null;
        return {
          card: card,
          top: Math.min(
            card ? card.top : Infinity,
            seat ? seat.top : Infinity,
          ),
        };
      }

      /**
       * 竖向安全区:顶部功能栏下沿 ~ 输入框上沿之间。胶囊和面板都必须待在这里,
       * 不压顶栏也不压输入框。
       */
      function computeSafeBounds(center, centerRect, layerRect) {
        if (!layerRect) return null;
        var topBar = findTopBar(center);
        var composer = findComposerBounds();
        var topBound = topBar
          ? topBar.bottom
          : centerRect
            ? centerRect.top
            : layerRect.top;
        var bottomBound = composer
          ? composer.top
          : centerRect
            ? centerRect.bottom
            : layerRect.bottom;
        if (bottomBound - topBound < BUTTON_HEIGHT + BUTTON_GAP * 2) {
          return null;
        }
        return {
          topBar: topBar,
          composerCard: composer ? composer.card : null,
          composerTop: composer ? composer.top : null,
          topBound: topBound,
          bottomBound: bottomBound,
          lowestBottom: layerRect.bottom - bottomBound + BUTTON_GAP,
          highestBottom: layerRect.bottom - topBound - BUTTON_GAP - BUTTON_HEIGHT,
        };
      }

      /**
       * 按钮绝对定位在会话中心列左下角;面板以按钮为锚点向上弹出。
       * 返回按钮相对 overlay 的 left/bottom,以及面板的 viewport left/bottom/width。
       *
       * 两处随 0.2.1 布局做的适配:
       * 1) 底部可能新增 `shell.bottom` 行(状态栏/检查器占位),按钮改为相对**中心列**
       *    底边定位,而不是相对整个 frame 底边,否则它会落进底部行里;
       * 2) 会话进行中输入框卡片贴底,卡片左缘会压住入口按钮(挡住加号/访问模式等
       *    控件)。横向冲突时把入口抬到输入框卡片上方,面板再叠在入口之上。
       */
      function computePlacement() {
        var center = findCenterColumn();
        var layer = findOverlayLayer();
        var centerRect = center ? center.getBoundingClientRect() : null;
        var layerRect = layer ? layer.getBoundingClientRect() : null;
        var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        var layerBottom = layerRect ? layerRect.bottom : viewportHeight;
        var layerLeft = layerRect ? layerRect.left : 0;
        var layerWidth = layerRect ? layerRect.width : viewportWidth;
        var layerHeight = layerRect ? layerRect.height : viewportHeight;
        var safe = computeSafeBounds(center, centerRect, layerRect);
        if (safe && safe.highestBottom < safe.lowestBottom) safe = null;
        var badgeWidth = triggerRef.current
          ? triggerRef.current.getBoundingClientRect().width
          : 0;
        var maxLayerLeft = layerRect
          ? Math.max(VIEWPORT_GAP, layerRect.width - badgeWidth - VIEWPORT_GAP)
          : Infinity;
        var maxLayerBottom = layerRect
          ? Math.max(VIEWPORT_GAP, layerRect.height - BUTTON_HEIGHT - VIEWPORT_GAP)
          : Infinity;

        var buttonLeft = VIEWPORT_GAP;
        var buttonBottom = BUTTON_BOTTOM;
        if (position.kind === "custom") {
          buttonLeft = clamp(
            position.left,
            VIEWPORT_GAP,
            maxLayerLeft,
          );
          buttonBottom = clamp(position.bottom, VIEWPORT_GAP, maxLayerBottom);
          if (safe) {
            buttonBottom = clamp(buttonBottom, safe.lowestBottom, safe.highestBottom);
          }
        } else {
          var corner = position.corner;
          var horizontalToComposer =
            safe &&
            safe.composerCard &&
            (corner === "bottom-left" || corner === "bottom-right");
          if (corner === "bottom-right" || corner === "top-right") {
            if (horizontalToComposer) {
              buttonLeft = safe.composerCard.right - layerLeft - badgeWidth;
            } else if (centerRect && layerRect) {
              buttonLeft =
                centerRect.right - layerLeft - badgeWidth - VIEWPORT_GAP;
            } else {
              buttonLeft = viewportWidth - badgeWidth - VIEWPORT_GAP;
            }
          } else {
            if (horizontalToComposer) {
              buttonLeft = safe.composerCard.left - layerLeft;
            } else if (centerRect && layerRect) {
              buttonLeft = centerRect.left - layerLeft + VIEWPORT_GAP;
            }
          }
          buttonLeft = clamp(buttonLeft, VIEWPORT_GAP, maxLayerLeft);

          if (corner === "top-left" || corner === "top-right") {
            if (safe) {
              buttonBottom = safe.highestBottom;
            } else if (centerRect && layerRect) {
              buttonBottom =
                layerBottom -
                (centerRect.top + VIEWPORT_GAP) -
                BUTTON_HEIGHT;
            } else {
              buttonBottom = layerHeight - 56 - BUTTON_HEIGHT;
            }
          } else {
            if (safe) {
              buttonBottom = safe.lowestBottom;
            } else if (centerRect && layerRect) {
              buttonBottom = Math.max(
                BUTTON_BOTTOM,
                Math.round(layerRect.bottom - centerRect.bottom) + BUTTON_BOTTOM,
              );
            }
          }
          buttonBottom = clamp(buttonBottom, VIEWPORT_GAP, maxLayerBottom);
          if (safe) {
            buttonBottom = clamp(buttonBottom, safe.lowestBottom, safe.highestBottom);
          }
        }

        var buttonTop = layerBottom - buttonBottom - BUTTON_HEIGHT;
        var buttonLeftViewport = layerLeft + buttonLeft;

        var panelWidth = Math.min(PANEL_MAX_WIDTH, Math.max(0, viewportWidth - VIEWPORT_GAP * 2));
        var alignRight;
        if (position.kind === "corner") {
          alignRight =
            position.corner === "bottom-right" || position.corner === "top-right";
        } else {
          alignRight = buttonLeftViewport + badgeWidth > viewportWidth / 2;
        }
        var panelLeft = alignRight
          ? buttonLeftViewport + badgeWidth - panelWidth
          : buttonLeftViewport;
        panelLeft = clamp(
          panelLeft,
          VIEWPORT_GAP,
          Math.max(VIEWPORT_GAP, viewportWidth - panelWidth - VIEWPORT_GAP),
        );

        var openBelow;
        if (position.kind === "corner") {
          openBelow =
            position.corner === "top-left" || position.corner === "top-right";
        } else if (safe) {
          var badgeCenter = layerBottom - buttonBottom - BUTTON_HEIGHT / 2;
          openBelow = badgeCenter < (safe.topBound + safe.bottomBound) / 2;
        } else {
          openBelow = buttonTop < viewportHeight / 2;
        }
        var panelTop = null;
        var panelBottom = null;
        var availableHeight;
        if (openBelow) {
          panelTop = clamp(
            buttonTop + BUTTON_HEIGHT + BUTTON_GAP,
            VIEWPORT_GAP,
            Math.max(VIEWPORT_GAP, viewportHeight - VIEWPORT_GAP - 140),
          );
          var lowerLimit =
            safe && safe.composerTop !== null
              ? safe.composerTop - BUTTON_GAP
              : viewportHeight - VIEWPORT_GAP;
          availableHeight = lowerLimit - panelTop;
        } else {
          panelBottom = clamp(
            viewportHeight - buttonTop + BUTTON_GAP,
            VIEWPORT_GAP,
            Math.max(VIEWPORT_GAP, viewportHeight - VIEWPORT_GAP),
          );
          var upperLimit =
            safe && safe.topBar
              ? safe.topBar.bottom + BUTTON_GAP
              : VIEWPORT_GAP;
          availableHeight = buttonTop - BUTTON_GAP - upperLimit;
        }
        var panelMaxHeight = Math.max(
          140,
          Math.min(
            640,
            Math.round(viewportHeight * 0.74),
            Math.round(availableHeight),
          ),
        );

        return {
          buttonLeft: Math.round(buttonLeft),
          buttonBottom: Math.round(buttonBottom),
          buttonWidth: Math.round(badgeWidth),
          panelLeft: Math.round(panelLeft),
          panelTop: panelTop === null ? null : Math.round(panelTop),
          panelBottom: panelBottom === null ? null : Math.round(panelBottom),
          panelMaxHeight: Math.round(panelMaxHeight),
          panelWidth: Math.round(panelWidth),
        };
      }

      function updatePlacement() {
        setPlacement(computePlacement());
      }

      function toggleOpen() {
        var next = !open;
        if (next) updatePlacement();
        setOpen(next);
      }

      function cyclePosition() {
        var next;
        if (position.kind === "corner") {
          var index = CORNERS.indexOf(position.corner);
          next = CORNERS[(index + 1) % CORNERS.length];
        } else {
          next = "bottom-right";
        }
        var value = { kind: "corner", corner: next };
        setPosition(value);
        savePosition(value);
      }

      function onBadgeClick() {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          return;
        }
        toggleOpen();
      }

      function onBadgePointerDown(event) {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (!placement) return;
        var layer = findOverlayLayer();
        var layerRect = layer ? layer.getBoundingClientRect() : null;
        var badgeWidth = triggerRef.current
          ? triggerRef.current.getBoundingClientRect().width
          : 0;
        var startX = event.clientX;
        var startY = event.clientY;
        var startLeft = placement.buttonLeft;
        var startBottom = placement.buttonBottom;
        var moved = false;
        var latest = null;

        function onMove(moveEvent) {
          var dx = moveEvent.clientX - startX;
          var dy = moveEvent.clientY - startY;
          if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
          moved = true;
          if (moveEvent.cancelable) moveEvent.preventDefault();
          var center = findCenterColumn();
          var centerRect = center ? center.getBoundingClientRect() : null;
          var safe = computeSafeBounds(center, centerRect, layerRect);
          var maxLeft = layerRect
            ? Math.max(VIEWPORT_GAP, layerRect.width - badgeWidth - VIEWPORT_GAP)
            : Infinity;
          var maxBottom = layerRect
            ? Math.max(VIEWPORT_GAP, layerRect.height - BUTTON_HEIGHT - VIEWPORT_GAP)
            : Infinity;
          var minBottom = safe && safe.highestBottom >= safe.lowestBottom
            ? safe.lowestBottom
            : VIEWPORT_GAP;
          if (safe && safe.highestBottom >= safe.lowestBottom) {
            maxBottom = safe.highestBottom;
          }
          latest = {
            kind: "custom",
            left: Math.round(clamp(startLeft + dx, VIEWPORT_GAP, maxLeft)),
            bottom: Math.round(clamp(startBottom - dy, minBottom, maxBottom)),
          };
          setPosition(latest);
        }

        function finish() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", finish);
          window.removeEventListener("pointercancel", finish);
          if (moved) {
            suppressClickRef.current = true;
            if (latest) savePosition(latest);
            window.setTimeout(function () {
              suppressClickRef.current = false;
            }, 0);
          }
        }

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", finish);
        window.addEventListener("pointercancel", finish);
      }

      // The panel renders before the trigger in DOM order, so opening it leaves
      // focus behind: a keyboard user would have to shift-Tab backwards to reach
      // it. Move focus in on open and hand it back to the trigger on close.
      React.useEffect(
        function () {
          if (open) {
            if (closeRef.current) closeRef.current.focus();
          } else if (wasOpenRef.current) {
            if (triggerRef.current) triggerRef.current.focus();
          }
          wasOpenRef.current = open;
        },
        [open],
      );

      React.useEffect(
        function () {
          if (!open) return;
          var current = true;
          setState({ status: "loading" });
          Promise.resolve()
            .then(function () {
              return fetch(STATS_URL, { cache: "no-store", credentials: "same-origin" });
            })
            .then(function (res) {
              // 失败响应也带 JSON(code):凭据未配置时 host 回 424 +
              // credential_not_configured,面板据此给出可操作的提示。
              return res.json().then(
                function (snapshot) {
                  if (snapshot && snapshot.ok === true) return snapshot;
                  var failure = new Error(
                    snapshot && snapshot.error ? snapshot.error : "invalid snapshot (HTTP " + res.status + ")",
                  );
                  failure.code = snapshot && snapshot.code;
                  throw failure;
                },
                function () {
                  throw new Error("opencode-usage stats returned a non-JSON response (HTTP " + res.status + ")");
                },
              );
            })
            .then(
              function (snapshot) {
                if (!current) return;
                if (!snapshot || snapshot.ok !== true) {
                  throw new Error("invalid snapshot");
                }
                setState({ status: "ready", snapshot: snapshot });
              },
              function (error) {
                if (!current) return;
                setState({
                  status: "error",
                  message: String(error?.message ?? error),
                  code: error?.code ?? null,
                });
              },
            );
          return function () {
            current = false;
          };
        },
        [open, request],
      );

      // 徽标宽度会随“滚动已用 x%”出现而变化,而入口位置取决于该宽度:
      // 数据/错误状态变化后重新量一次,避免入口压到输入框卡片上。
      React.useEffect(
        function () {
          updatePlacement();
        },
        [state],
      );

      React.useEffect(
        function () {
          if (!open) return;
          var timer = window.setInterval(function () {
            setRequest(function (value) {
              return value + 1;
            });
          }, REFRESH_MS);
          return function () {
            window.clearInterval(timer);
          };
        },
        [open],
      );

      React.useLayoutEffect(
        function () {
          updatePlacement();
          var center = findCenterColumn();
          var composer =
            typeof document.querySelector === "function"
              ? document.querySelector("[data-composer-seat]")
              : null;
          var header = findTopBarElement(center);
          var observer =
            typeof ResizeObserver !== "undefined" && center
              ? new ResizeObserver(updatePlacement)
              : null;
          if (observer) {
            observer.observe(center);
            if (composer) observer.observe(composer);
            if (header) observer.observe(header);
          }
          window.addEventListener("resize", updatePlacement);
          return function () {
            if (observer) observer.disconnect();
            window.removeEventListener("resize", updatePlacement);
          };
        },
        [],
      );

      React.useEffect(
        function () {
          updatePlacement();
        },
        [position],
      );

      React.useEffect(
        function () {
          if (!open) return;
          function onKey(event) {
            if (event.key === "Escape") setOpen(false);
          }
          function onPointer(event) {
            if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
          }
          document.addEventListener("keydown", onKey);
          document.addEventListener("pointerdown", onPointer);
          return function () {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
          };
        },
        [open],
      );

      function retry() {
        setState({ status: "loading" });
        setRequest(function (value) {
          return value + 1;
        });
      }

      var body = [];
      if (state.status === "idle" || state.status === "loading") {
        body.push(
          React.createElement("p", { className: "ou_status", key: "loading" }, t("loading")),
        );
      }
      if (state.status === "error") {
        var failureText =
          state.code === "credential_not_configured"
            ? t("credentialMissing")
            : t("error") + (state.message ? ": " + state.message : "");
        body.push(
          React.createElement(
            "div",
            { className: "ou_failure", key: "error" },
            React.createElement("p", { role: "alert" }, failureText),
            React.createElement("button", { type: "button", onClick: retry }, t("retry")),
          ),
        );
      }
      if (state.status === "ready") {
        var periods = state.snapshot.periods;
        var weeklyPeriod = periods.weekly || periods.week;
        var monthlyPeriod = periods.monthly || periods.month;
        body.push(
          React.createElement(
            "div",
            { className: "ou_cards", key: "cards" },
            periods.rolling
              ? React.createElement(PeriodCard, { key: "rolling", period: periods.rolling, t: t })
              : null,
            weeklyPeriod
              ? React.createElement(PeriodCard, { key: "weekly", period: weeklyPeriod, t: t })
              : null,
            monthlyPeriod
              ? React.createElement(PeriodCard, { key: "monthly", period: monthlyPeriod, t: t })
              : null,
          ),
        );
      }

      var rolling = state.status === "ready" ? state.snapshot.periods.rolling : null;

      return React.createElement(
        "div",
        {
          ref: rootRef,
          className: "ou_layer",
          style: placement
            ? { left: placement.buttonLeft + "px", bottom: placement.buttonBottom + "px" }
            : undefined,
        },
        open
          ? React.createElement(
              "section",
              {
                className: "ou_panel",
                id: panelId,
                role: "dialog",
                "aria-label": t("panelTitle"),
                style: placement
                  ? {
                      left: placement.panelLeft + "px",
                      top:
                        placement.panelTop === null
                          ? "auto"
                          : placement.panelTop + "px",
                      bottom:
                        placement.panelBottom === null
                          ? "auto"
                          : placement.panelBottom + "px",
                      width: placement.panelWidth + "px",
                      maxHeight: placement.panelMaxHeight + "px",
                    }
                  : undefined,
              },
              React.createElement(
                "header",
                { className: "ou_header" },
                React.createElement(
                  "div",
                  null,
                  React.createElement("div", { className: "ou_title" }, t("panelTitle")),
                  state.status === "ready"
                    ? React.createElement(
                        "div",
                        { className: "ou_subtitle" },
                        t("subtitle", {
                          provider: state.snapshot.provider,
                          time: formatTime(state.snapshot.generatedAt),
                        }),
                      )
                    : React.createElement(
                        "div",
                        { className: "ou_subtitle" },
                        t("panelSubtitle"),
                      ),
                ),
                React.createElement(
                  "div",
                  { className: "ou_headerActions" },
                  React.createElement(
                    "button",
                    {
                      type: "button",
                      className: "ou_position",
                      title: t("moveHint"),
                      "aria-label": t("moveHint"),
                      onClick: cyclePosition,
                    },
                    t("move"),
                  ),
                  React.createElement(
                    "button",
                    {
                      type: "button",
                      className: "ou_close",
                      ref: closeRef,
                      "aria-label": t("close"),
                      onClick: function () {
                        setOpen(false);
                      },
                    },
                    React.createElement(CloseIcon),
                  ),
                ),
              ),
              React.createElement("div", { className: "ou_body" }, body),
            )
          : null,
        React.createElement(
          "div",
          { className: "ou_footerButtons" },
          React.createElement(
            "button",
            {
              type: "button",
              className: "ou_badge",
              ref: triggerRef,
              "data-open": open ? "true" : "false",
              "aria-label": t("trigger"),
              title: t("moveHint"),
              "aria-expanded": open,
              "aria-controls": open ? panelId : undefined,
              onClick: onBadgeClick,
              onPointerDown: onBadgePointerDown,
            },
            React.createElement("span", { className: "ou_badgeIcon" }, React.createElement(UsageIcon)),
            React.createElement("span", { className: "ou_badgeLabel" }, t("trigger")),
            rolling
              ? React.createElement(
                  "span",
                  { className: "ou_badgeMeta" },
                  t("triggerMeta", {
                    percent: formatPercent(rolling.percent),
                  }),
                )
              : null,
          ),
        ),
      );
    }

    var zh = {
      trigger: "OpenCode Go 用量",
      triggerMeta: "滚动已用 {percent}",
      panelTitle: "OpenCode Go 订阅用量",
      panelSubtitle: "总额度 / 已用 / 剩余",
      subtitle: "{provider} · 更新于 {time}",
      loading: "正在查询订阅用量…",
      error: "暂时无法查询用量",
      retry: "重试",
      close: "关闭",
      move: "位置",
      moveHint: "换个位置（也可拖动用量徽标自由移动）",
      rollingTitle: "滚动用量",
      weeklyTitle: "每周用量",
      monthlyTitle: "每月用量",
      rollingWindow: "5 小时滚动窗口",
      weeklyWindow: "自然周窗口",
      monthlyWindow: "自然月窗口",
      usedPercent: "已用",
      usedRemaining: "已用 {used} · 剩余 {remaining}",
      resetsAt: "额度重置:{time}",
      limitReached: "已达额度上限",
      credentialMissing:
        "未配置 OpenCode Go API key:请在 ~/.dsh/.credentials.yaml 或环境变量中设置 OPENCODE_GO_API_KEY。",
    };

    var en = {
      trigger: "OpenCode Go usage",
      triggerMeta: "Rolling used {percent}",
      panelTitle: "OpenCode Go subscription usage",
      panelSubtitle: "Limit / used / remaining",
      subtitle: "{provider} · updated {time}",
      loading: "Reading subscription usage…",
      error: "Usage is temporarily unavailable",
      retry: "Retry",
      close: "Close",
      move: "Position",
      moveHint: "Move panel (or drag the usage badge)",
      rollingTitle: "Rolling usage",
      weeklyTitle: "Weekly usage",
      monthlyTitle: "Monthly usage",
      rollingWindow: "5-hour rolling window",
      weeklyWindow: "Weekly window",
      monthlyWindow: "Monthly window",
      usedPercent: "used",
      usedRemaining: "Used {used} · Remaining {remaining}",
      resetsAt: "Resets at {time}",
      limitReached: "Limit reached",
      credentialMissing:
        "No OpenCode Go API key configured: set OPENCODE_GO_API_KEY in ~/.dsh/.credentials.yaml or the environment.",
    };

    function apply(ctx) {
      ctx.effect(
        function () {
          return ctx.locale.register(NS, { zh: zh, en: en });
        },
        "opencode-usage: dictionaries",
      );

      ctx.slots.inject("shell.overlay", function () {
        return ctx.slots.register(
          {
            name: "shell.overlay",
            id: "opencode-usage",
            order: 100,
            locale: NS,
          },
          OpenCodeUsagePanel,
        );
      });
    }

    exports.NS = NS;
    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
