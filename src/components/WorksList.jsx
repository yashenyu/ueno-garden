import { useEffect, useRef, useImperativeHandle, forwardRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const WORKS = [
  { index: 0, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2024" },
  { index: 1, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2024" },
  { index: 2, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2023" },
  { index: 3, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2023" },
  { index: 4, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2024" },
  { index: 5, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2024" },
  { index: 6, title: "Lorem Ipsum", category: "Lorem Ipsum", year: "2023" },
];

// ─── Configuration ────────────────────────────────────────────────────────
const CONTAINER_WIDTH = "80%";
const SPACER_HEIGHT = "200vh"; // User requested "more scrolling"
// Aspect ratio: 15% thinner height. 
// Original: 337 width / 190 height. New height = 190 * 0.85 = 161.5.
const IMAGE_ASPECT_RATIO = "337 / 161.5";

const WorksList = forwardRef(function WorksList({ activeIndex, slides, paused, showActive = false }, ref) {
  const itemRefs = useRef([]);
  const wrapperRefs = useRef([]);
  const imgRefs = useRef([]);
  const triggersRef = useRef([]);

  useImperativeHandle(ref, () => ({
    // Return the image wrapper element for the active item
    getActiveImageWrapper() {
      // The active item is the one that corresponds to the active slide.
      // In this logic, if activeIndex is 0, then WORKS[0] is the target.
      return wrapperRefs.current[activeIndex];
    },
  }), [activeIndex]);

  // ─── Scroll-reveal triggers ─────────────────────────────────────────────
  useEffect(() => {
    triggersRef.current.forEach(st => st.kill());
    triggersRef.current = [];

    // Force strict reset of all items first to avoid lingering GSAP styles
    // However, we want to animate them in.

    // We must ensure the Active Item is Opacity 0.
    // We must ensure Inactive Items are Opacity 1 (if visible) or 0 (if waiting to reveal).

    const raf = requestAnimationFrame(() => {
      WORKS.forEach((work) => {
        const li = itemRefs.current[work.index];
        const imgWrap = wrapperRefs.current[work.index];
        if (!li || !imgWrap) return;

        if (work.index === activeIndex) {
          // ACTIVE ITEM: 
          // Controls visibility based on `showActive` prop (handover from Hero)
          // No pinning, so it scrolls naturally.
          gsap.set(imgWrap, { opacity: showActive ? 1 : 0, scale: 1 });

        } else {
          // INACTIVE ITEMS: Reveal logic
          // Reset to initial state for animation
          gsap.set(imgWrap, { opacity: 0, scale: 0.94 });

          const st = ScrollTrigger.create({
            trigger: li,
            start: "top 95%", // reveal a bit earlier
            once: true,
            onEnter: () => {
              gsap.to(imgWrap, {
                opacity: 1,
                scale: 1,
                duration: 1.2,
                ease: "power2.out",
                overwrite: true,
              });
            },
            // If it's already past start, onEnter fires immediately? 
            // Yes, standard ST behavior.
          });
          triggersRef.current.push(st);
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf);
      triggersRef.current.forEach(st => st.kill());
      triggersRef.current = [];
    };
  }, [activeIndex, showActive]); // Depend on showActive

  // ─── Hover handlers ───────────────────────────────
  const handleHover = (index) => {
    // Only animate if it's NOT the active item (which is effectively the hero)
    // OR if the hero has landed (logic can be added later).
    // For now, let's allow hover on everything that is visible.
    const img = imgRefs.current[index];
    if (!img) return;
    gsap.to(img, {
      scale: 1.05,
      duration: 0.5,
      ease: "power2.out",
      overwrite: true,
    });
  };

  const handleLeave = (index) => {
    const img = imgRefs.current[index];
    if (!img) return;
    gsap.to(img, {
      scale: 1,
      duration: 0.5,
      ease: "power2.out",
      overwrite: true,
    });
  };

  return (
    <div
      className="relative z-10"
      style={{
        width: CONTAINER_WIDTH,
        maxWidth: "none",
        margin: "0 auto",
        padding: "0",
        boxSizing: "border-box",
        paddingTop: SPACER_HEIGHT, // Ample space for the pinned scaling effect
      }}
    >
      <ul
        key={activeIndex}
        style={{
          display: "grid",
          gridTemplateColumns: "100%",
          gap: "clamp(40px, 5.6vw, 56px)",
          listStyle: "none",
          margin: 0,
          padding: 0,
        }}
      >
        {(() => {
          // Reorder the array in JavaScript so the DOM order is correct.
          // This prevents ScrollTrigger pin-spacer from breaking CSS order.
          const orderedWorks = [
            ...WORKS.slice(activeIndex),
            ...WORKS.slice(0, activeIndex)
          ];

          return orderedWorks.map((work) => {
            const isActive = work.index === activeIndex;
            const slide = slides?.[work.index];

            return (
              <li
                key={work.index}
                // We must use the stable index for refs so Hero component finds the right one
                ref={(el) => (itemRefs.current[work.index] = el)}
                style={{
                  opacity: 1,
                  pointerEvents: isActive ? "none" : "auto",
                  position: "relative",
                  // No CSS order needed because we rotated the array
                }}
              >
                {/* ── Image block ── */}
                <div
                  ref={(el) => (wrapperRefs.current[work.index] = el)}
                  onMouseEnter={() => handleHover(work.index)}
                  onMouseLeave={() => handleLeave(work.index)}
                  style={{
                    width: "100%",
                    aspectRatio: IMAGE_ASPECT_RATIO,
                    overflow: "hidden",
                    marginBottom: "clamp(12px, 1.8vw, 20px)",
                    // GSAP handles opacity
                    position: "relative",
                    boxSizing: "border-box",
                    cursor: "pointer",
                  }}
                >
                  {slide && (
                    <img
                      ref={(el) => (imgRefs.current[work.index] = el)}
                      src={slide.src}
                      alt={slide.alt}
                      draggable={false}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  )}
                </div>

                {/* ── Text row ── */}
                <a
                  href="#"
                  onClick={(e) => e.preventDefault()}
                  style={{ textDecoration: "none", color: "inherit", display: "flex", alignItems: "baseline", gap: "clamp(12px, 2vw, 24px)" }}
                >
                  <span style={{ fontFamily: "'Helvetica Neue', sans-serif", fontSize: "clamp(11px, 1.1vw, 13px)", fontWeight: 300, color: "#999", letterSpacing: "0.06em", minWidth: "24px" }}>
                    {String(work.index + 1).padStart(2, "0")}
                  </span>
                  <span style={{ fontFamily: "'Helvetica Neue', sans-serif", fontSize: "clamp(22px, 3.5vw, 42px)", fontWeight: 300, color: "#111", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
                    {work.title}
                  </span>
                  <span style={{ fontFamily: "'Helvetica Neue', sans-serif", fontSize: "clamp(11px, 1.1vw, 13px)", fontWeight: 300, color: "#999", letterSpacing: "0.04em", marginLeft: "auto" }}>
                    {work.category}
                  </span>
                  <span style={{ fontFamily: "'Helvetica Neue', sans-serif", fontSize: "clamp(11px, 1.1vw, 13px)", fontWeight: 300, color: "#bbb", letterSpacing: "0.02em", minWidth: "36px", textAlign: "right" }}>
                    {work.year}
                  </span>
                </a>

                {/* ── Divider ── */}
                <div style={{ marginTop: "clamp(14px, 2.5vw, 28px)", height: "1px", background: "#e8e8e8" }} />
              </li>
            );
          })
        })()}
      </ul>
    </div>
  );
});

export default WorksList;