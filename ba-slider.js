/* =====================================================================
   RamFam Builders: before/after comparison slider (vanilla JS, no library)

   Every element with [data-ba] on the page becomes a slider. To add a pair,
   copy one <figure class="ba-item"> block in the HTML and change the images,
   alt text and caption. No JS changes needed.

   Markup (inside the frame, in this order):
     .ba-after   (base layer, the "after" photo)
     .ba-before  (top layer, clipped from the right with clip-path)
     .ba-label--before / .ba-label--after   (pills, optional)
     .ba-divider > .ba-handle[role=slider]

   Position is a CSS custom property (--ba-pos) set once per animation frame.
   The before layer uses clip-path: inset() and the divider uses transform, so
   dragging never triggers layout. The frame's size is measured once at the
   start of a drag, not on every move.
   ===================================================================== */
(function () {
  "use strict";

  var STEP = 2, BIG_STEP = 10;      // keyboard steps, in percent
  var TOUCH_SLOP = 6;               // px of sideways movement before a touch drag starts
  var LABEL_ZONE = 18;              // a label dims once the divider is within this % of its edge

  function clamp(v) { return v < 0 ? 0 : v > 100 ? 100 : v; }

  function initBeforeAfter(frame) {
    if (frame.__ba) return frame.__ba;
    var handle = frame.querySelector(".ba-handle");
    var labelBefore = frame.querySelector(".ba-label--before");
    var labelAfter = frame.querySelector(".ba-label--after");
    var pos = clamp(parseFloat(frame.getAttribute("data-ba-start")) || 50);
    var raf = 0, rect = null, drag = null;

    function render() {
      raf = 0;
      var p = Math.round(pos * 10) / 10;
      frame.style.setProperty("--ba-pos", p + "%");
      if (handle) {
        handle.setAttribute("aria-valuenow", String(Math.round(p)));
        handle.setAttribute("aria-valuetext", Math.round(p) + "% before, " + (100 - Math.round(p)) + "% after");
      }
      if (labelBefore) labelBefore.classList.toggle("is-covered", p < LABEL_ZONE);
      if (labelAfter) labelAfter.classList.toggle("is-covered", p > 100 - LABEL_ZONE);
    }
    function set(p) {
      pos = clamp(p);
      if (!raf) raf = requestAnimationFrame(render);
    }
    function fromX(clientX) {
      return rect && rect.width ? ((clientX - rect.left) / rect.width) * 100 : pos;
    }

    function startDrag() {
      drag.active = true;
      frame.classList.add("is-dragging");
    }
    function endDrag(e) {
      if (!drag) return;
      // a touch tap (no sideways drag) jumps the divider to the tapped spot
      if (e && e.type === "pointerup" && drag.touch && !drag.active) set(fromX(e.clientX));
      if (frame.hasPointerCapture && frame.hasPointerCapture(drag.id)) frame.releasePointerCapture(drag.id);
      drag = null;
      frame.classList.remove("is-dragging");
    }

    frame.addEventListener("pointerdown", function (e) {
      if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
      rect = frame.getBoundingClientRect();            // measured once per drag
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === "touch", active: false };
      frame.setPointerCapture(e.pointerId);
      if (handle) handle.focus({ preventScroll: true });
      if (!drag.touch) {                                 // mouse / pen: jump and drag at once
        e.preventDefault();                              // no text selection or native image drag
        startDrag();
        set(fromX(e.clientX));
      }
      // touch: wait to see if this is a sideways drag, a tap, or a vertical scroll
      // (touch-action: pan-y lets the browser scroll; it then sends pointercancel)
    });
    frame.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.active) {
        var dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
        if (dx < TOUCH_SLOP || dx < dy) return;
        startDrag();
      }
      set(fromX(e.clientX));
    });
    frame.addEventListener("pointerup", endDrag);
    frame.addEventListener("pointercancel", endDrag);
    frame.addEventListener("lostpointercapture", function () { if (drag) endDrag(); });
    frame.addEventListener("dragstart", function (e) { e.preventDefault(); });

    if (handle) {
      handle.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? BIG_STEP : STEP, next = null;
        switch (e.key) {
          case "ArrowLeft": case "ArrowDown": next = pos - step; break;
          case "ArrowRight": case "ArrowUp": next = pos + step; break;
          case "PageDown": next = pos - BIG_STEP; break;
          case "PageUp": next = pos + BIG_STEP; break;
          case "Home": next = 0; break;
          case "End": next = 100; break;
        }
        if (next === null) return;
        e.preventDefault();
        set(next);
      });
    }

    Array.prototype.forEach.call(frame.querySelectorAll("img"), function (img) { img.draggable = false; });

    // Re-measure whenever the frame's size changes: window resize, or a hidden tab/panel
    // becoming visible (its size goes from 0 to real). Position is a percentage, so the handle
    // keeps its place; this keeps an in-progress drag accurate. Nothing is measured at load.
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        if (drag) rect = frame.getBoundingClientRect();
        if (!raf) raf = requestAnimationFrame(render);
      }).observe(frame);
    }
    render();
    frame.classList.add("is-ready");
    frame.__ba = { set: set, get: function () { return pos; } };
    return frame.__ba;
  }

  window.initBeforeAfter = initBeforeAfter;
  Array.prototype.forEach.call(document.querySelectorAll("[data-ba]"), initBeforeAfter);
})();
