import { useState, useEffect, useRef, useCallback } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(CustomEase);
CustomEase.create("slideshow-wipe", "0.6, 0.08, 0.02, 0.99");

const AUTO_PLAY_DURATION = 4.5;
const TRANSITION_DURATION = 1.1;
const CYCLE_DURATION = AUTO_PLAY_DURATION + TRANSITION_DURATION;
const PAN_DURATION = 5;

export default function ImageSlider({ slides, activeIndex: controlledIndex, onActiveIndexChange, paused = false }) {
  // ─── Internal state (used only when not controlled externally) ───
  const [internalIndex, setInternalIndex] = useState(0);
  const activeIndex = controlledIndex ?? internalIndex;

  const [displayCurrent, setDisplayCurrent] = useState(activeIndex + 1);

  // ─── Refs ────────────────────────────────────────────────
  const slideItemRefs = useRef([]);
  const slideImgRefs = useRef([]);
  const slideInnerRefs = useRef([]);
  const progressBarRef = useRef(null);

  // Animation Refs
  const timerTweenRef = useRef(null);
  const panTweenRef = useRef(null);
  const isChangingRef = useRef(false);
  const activeIndexRef = useRef(activeIndex);
  const pausedRef = useRef(paused);
  const transitionCountRef = useRef(0);

  // Keep refs in sync
  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  // ─── Pause / Resume Logic ────────────────────────────────
  useEffect(() => {
    pausedRef.current = paused;

    if (paused) {
      // MINIMIZED STATE
      // timer stops
      timerTweenRef.current?.pause();
      // pan stops
      panTweenRef.current?.pause();
    } else {
      // FULL STATE
      // timer resumes
      timerTweenRef.current?.resume();
      // pan resumes
      panTweenRef.current?.play();
    }
  }, [paused]);

  // ─── Transition Configs ──────────────────────────────────
  const getTransitionConfig = (direction) => {
    if (direction === 0 || direction === 2) {
      const sign = direction === 0 ? 1 : -1;
      return {
        currentSlide: { xPercent: -100 * sign },
        currentSlideInner: { xPercent: 50 * sign },
        nextSlideFrom: { xPercent: 100 * sign, yPercent: 0 },
        nextSlideTo: { xPercent: 0 },
        nextInnerFrom: { xPercent: -50 * sign, yPercent: 0 },
        nextInnerTo: { xPercent: 0 },
      };
    }
    if (direction === 1) {
      return {
        currentSlide: { yPercent: -100 },
        currentSlideInner: { yPercent: 50 },
        nextSlideFrom: { xPercent: 0, yPercent: 100 },
        nextSlideTo: { yPercent: 0 },
        nextInnerFrom: { xPercent: 0, yPercent: -50 },
        nextInnerTo: { yPercent: 0 },
      };
    }
    return {
      currentSlide: { yPercent: 100 },
      currentSlideInner: { yPercent: -50 },
      nextSlideFrom: { xPercent: 0, yPercent: -100 },
      nextSlideTo: { yPercent: 0 },
      nextInnerFrom: { xPercent: 0, yPercent: 50 },
      nextInnerTo: { yPercent: 0 },
    };
  };

  // ─── Core Animation Logic ────────────────────────────────
  const startPanAnimation = useCallback((index) => {
    const targetInfo = slideInnerRefs.current[index];
    if (!targetInfo) return;

    // Create the tween but manage state based on props
    // We store it in ref to control it
    panTweenRef.current = gsap.fromTo(
      targetInfo,
      { scale: 1.14 },
      {
        scale: 1,
        duration: PAN_DURATION,
        ease: "power2.out",
        paused: true, // Start paused, decide below
        overwrite: "auto" // Changed from true to "auto"
      }
    );

    // If NOT paused (Full Mode), auto-play
    // If paused (Minimized Mode), stay paused
    if (!pausedRef.current) {
      panTweenRef.current.play();
    }
  }, []);

  const changeSlide = useCallback((nextIndex, currentIndex) => {
    if (isChangingRef.current) return;
    isChangingRef.current = true;

    setInternalIndex(nextIndex);
    setDisplayCurrent(nextIndex + 1);
    onActiveIndexChange?.(nextIndex);

    const direction = transitionCountRef.current % 4;
    const config = getTransitionConfig(direction);

    const currentSlide = slideItemRefs.current[currentIndex];
    const nextSlide = slideItemRefs.current[nextIndex];
    const currentImg = slideImgRefs.current[currentIndex];
    const currentInner = slideInnerRefs.current[currentIndex];
    const nextInner = slideInnerRefs.current[nextIndex];

    nextSlide.classList.add("is-active");

    gsap.timeline({
      defaults: { duration: TRANSITION_DURATION, ease: "slideshow-wipe" },
      onComplete: () => {
        isChangingRef.current = false;
        currentSlide.classList.remove("is-active");
        transitionCountRef.current += 1;
      },
    })
      .to(currentSlide, config.currentSlide, 0)
      .to(currentInner, config.currentSlideInner, 0)
      .to(currentImg, { scale: 1.2, overwrite: true }, 0)
      .fromTo(nextSlide, config.nextSlideFrom, config.nextSlideTo, 0)
      // We manually handle the PAN for the next slide via startPanAnimation to capture the Ref
      .add(() => {
        startPanAnimation(nextIndex);
      }, 0)
      .fromTo(nextInner, config.nextInnerFrom, config.nextInnerTo, 0);

  }, [onActiveIndexChange, startPanAnimation]); // Depend on startPanAnimation which is stable

  // ─── Timer / Loop ────────────────────────────────────────
  const startTimer = useCallback(() => {
    if (timerTweenRef.current) timerTweenRef.current.kill();

    timerTweenRef.current = gsap.timeline({
      onComplete: () => {
        // If "paused" prop is true, we technically shouldn't complete? 
        // But gsap.timeline().pause() handles that.
        // If we are here, we must be running.
        const current = activeIndexRef.current;
        const next = (current + 1) % slides.length;

        // Timer just triggers the change, changeSlide handles animation
        changeSlide(next, current);
        startTimer(); // Loop
      },
    });

    timerTweenRef.current.fromTo(
      progressBarRef.current,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: CYCLE_DURATION,
        ease: "linear",
      }
    );

    // If currently paused (minimized), we pause it immediately
    if (pausedRef.current) {
      timerTweenRef.current.pause();
    }

  }, [changeSlide, slides.length]);

  // ─── Mount / Unmount ─────────────────────────────────────
  useEffect(() => {
    const firstSlide = slideItemRefs.current[activeIndex];
    if (firstSlide) firstSlide.classList.add("is-active");

    startPanAnimation(activeIndex);
    startTimer();

    return () => {
      if (timerTweenRef.current) timerTweenRef.current.kill();
      if (panTweenRef.current) panTweenRef.current.kill();
      gsap.killTweensOf([
        ...slideItemRefs.current,
        ...slideImgRefs.current,
        ...slideInnerRefs.current,
        progressBarRef.current,
      ]);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Render ──────────────────────────────────────────────
  return (
    <div
      className="relative w-full h-full overflow-hidden bg-black"
    >
      {/* Slides */}
      <div
        className="relative w-full h-full"
        style={{ display: "grid", gridTemplateColumns: "100%", gridTemplateRows: "100%" }}
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            ref={(el) => (slideItemRefs.current[i] = el)}
            className="slide-item"
            style={{
              gridColumn: 1,
              gridRow: 1,
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              opacity: 0,
              pointerEvents: "none",
            }}
          >
            <div
              ref={(el) => (slideInnerRefs.current[i] = el)}
              style={{ position: "relative", width: "100%", height: "100%" }}
            >
              <img
                ref={(el) => (slideImgRefs.current[i] = el)}
                src={slide.src}
                alt={slide.alt}
                draggable={false}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Progress Bar */}
      <div className="absolute bottom-0 left-0 w-full slider-controls" style={{ height: "6px", background: "rgba(255,255,255,0.2)" }}>
        <span
          ref={progressBarRef}
          style={{
            display: "block",
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "#fff",
            transformOrigin: "left",
            // We set initial scale in animation, but good to init 0
            transform: "scaleX(0)",
          }}
        />
      </div>

      {/* Counter */}
      <div
        className="absolute bottom-10 right-10 flex items-center text-white slider-controls"
        style={{ fontFamily: "'Helvetica Neue', sans-serif", fontSize: "18px", letterSpacing: "0.08em", opacity: 0.7, gap: "4px" }}
      >
        <span style={{ fontWeight: 300 }}>{String(displayCurrent).padStart(2, "0")}</span>
        <span style={{ opacity: 0.4 }}>/</span>
        <span style={{ fontWeight: 300 }}>{String(slides.length).padStart(2, "0")}</span>
      </div>

      <style>{`
        .slide-item.is-active {
          opacity: 1 !important;
          pointer-events: auto !important;
        }
      `}</style>
    </div>
  );
}
