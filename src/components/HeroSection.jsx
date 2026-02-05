import { useState, useEffect, useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ImageSlider from "./ImageSlider";
import WorksList from "./WorksList";

gsap.registerPlugin(ScrollTrigger);

const SLIDES = [
  { src: "/img/main/m1.jpg", alt: "Slide 1" },
  { src: "/img/main/m2.jpg", alt: "Slide 2" },
  { src: "/img/main/m3.jpg", alt: "Slide 3" },
  { src: "/img/main/m4.jpg", alt: "Slide 4" },
  { src: "/img/main/m5.jpg", alt: "Slide 5" },
  { src: "/img/main/m6.jpg", alt: "Slide 6" },
  { src: "/img/main/m7.jpg", alt: "Slide 7" },
];

export default function HeroSection() {
  // ─── State ───────────────────────────────────────────────
  const [activeIndex, setActiveIndex] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false); // Controls Handover (visibility swap)
  const [isLocked, setIsLocked] = useState(false); // Controls Immediate Pause (Ken Burns freeze)

  // ─── Refs ────────────────────────────────────────────────
  const heroWrapperRef = useRef(null);   // Fixed container
  const worksListRef = useRef(null);     // To get target slot
  const isScrolledRef = useRef(isScrolled); // Track state for closure access
  const isLockedRef = useRef(isLocked);

  // Sync refs
  useEffect(() => {
    isScrolledRef.current = isScrolled;
    isLockedRef.current = isLocked;
  }, [isScrolled, isLocked]);

  // ─── Animation Logic ─────────────────────────────────────
  useLayoutEffect(() => {
    // We use a context for easy cleanup
    const ctx = gsap.context(() => {
      // 1. Get measurements
      const heroEl = heroWrapperRef.current;
      const worksList = worksListRef.current;

      if (!heroEl || !worksList) return;

      const targetWrapper = worksList.getActiveImageWrapper();
      // If content isn't ready, we might need to wait or rely on ResizeObserver.
      // Assuming initial render is stable.
      if (!targetWrapper) return;

      // Force recalculation of everything
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const targetRect = targetWrapper.getBoundingClientRect();
      // Need absolute top relative to document top (start)
      // Since at start scrollY is 0, clientRect.top IS absolute top.
      const absoluteTargetTop = window.scrollY + targetRect.top;
      const targetWidth = targetRect.width;
      const targetHeight = targetRect.height;

      // 2. Calculate Roll-up Distance
      // We want the animation to end when the "Hole" (target) reaches the "Pinned Hero" (center).
      const centeredTop = (viewportHeight - targetHeight) / 2;

      const scrollDistance = absoluteTargetTop - centeredTop;

      // 3. Create the ScrollTrigger
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: document.body, // drive by whole page scroll
          start: "top top",
          end: `+=${scrollDistance}`,
          scrub: 0.1, // Smooth!
          onUpdate: (self) => {
            // ─── Immediate Lock Logic ───
            const _isLocked = isLockedRef.current;
            // If we have started scrolling (progress > 0), LOCK the slideshow.
            // We use a tiny threshold to avoid accidental micro-scrolls if desired, 
            // but user said "The moment... scroll triggers". So > 0 is correct.
            if (self.progress > 0.001 && !_isLocked) {
              setIsLocked(true);
            }
            // If we return to the VERY top, unlock.
            if (self.progress <= 0.001 && _isLocked) {
              setIsLocked(false);
            }

            // ─── Handover Logic ───
            const _isScrolled = isScrolledRef.current;
            if (self.progress >= 0.995 && !_isScrolled) {
              setIsScrolled(true);
            }
            if (self.progress < 0.995 && _isScrolled) {
              setIsScrolled(false);
            }
          },
        }
      });

      tl.fromTo(heroEl,
        {
          width: "100%", // relative to viewport since fixed
          height: "100%",
          top: 0,
          left: 0,
          borderRadius: "0px"
        },
        {
          width: targetWidth,
          height: targetHeight,
          top: centeredTop,
          left: (viewportWidth - targetWidth) / 2, // Center X
          borderRadius: "0px",
          ease: "none"
        }
      )
        .to(".slider-controls", { opacity: 0, duration: 0.2 }, 0); // Fade out controls early


    });

    return () => ctx.revert();
  }, [activeIndex]); // Re-run if active index changes (target changes)

  return (
    <>
      {/* 
        Fixed Hero Layer. 
        Hidden when `isScrolled` is true (handover complete).
      */}
      <div
        ref={heroWrapperRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          zIndex: 50,
          pointerEvents: isScrolled ? "none" : "auto",
          overflow: "hidden",
          opacity: isScrolled ? 0 : 1, // Hide when swapped
          willChange: "transform, width, height, top, left",
        }}
      >
        <ImageSlider
          slides={SLIDES}
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          paused={isLocked} /* Pause immediately when locked (scroll > 0) */
        />
      </div>

      {/* WorksList with handover prop */}
      <WorksList
        ref={worksListRef}
        activeIndex={activeIndex}
        slides={SLIDES}
        showActive={isScrolled} // Only show the list item when Hero is done
      />
    </>
  );
}