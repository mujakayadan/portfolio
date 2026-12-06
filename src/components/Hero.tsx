import { motion } from "framer-motion";
import { lazy, Suspense, useEffect, useState } from "react";
import { usePortfolio } from "../context/PortfolioContext";
import usePrefersReducedMotion from "../hooks/usePrefersReducedMotion";
import { styles } from "../styles";

const ComputersCanvas = lazy(() => import("./canvas/Computers"));

interface TypewriterTextProps {
  texts: string[];
}

const TypewriterText = ({ texts }: TypewriterTextProps) => {
  const reducedMotion = usePrefersReducedMotion();
  const [displayText, setDisplayText] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(true);

  useEffect(() => {
    if (reducedMotion) return;

    const typingInterval = setInterval(() => {
      if (isTyping) {
        const currentText = texts[currentIndex];
        if (displayText.length < currentText.length) {
          setDisplayText((prevText) => currentText.slice(0, prevText.length + 1));
        } else {
          setIsTyping(false);
          clearInterval(typingInterval);
          setTimeout(() => {
            setIsTyping(true);
            setDisplayText("");
            setCurrentIndex((prevIndex) => (prevIndex + 1) % texts.length);
          }, 2000);
        }
      }
    }, 100);

    return () => {
      clearInterval(typingInterval);
    };
  }, [currentIndex, isTyping, texts, displayText, reducedMotion]);

  if (reducedMotion) {
    return (
      <span className="inline-block text-[#915EFF] font-bold" aria-live="polite">
        {texts[0]}
      </span>
    );
  }

  return (
    <span className="inline-block text-[#915EFF] font-bold">
      {displayText.split("").map((char, index) => (
        <motion.span
          key={displayText.slice(0, index + 1)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.1 }}
        >
          {char}
        </motion.span>
      ))}
      {isTyping && (
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
          className="inline-block ml-1"
        >
          |
        </motion.span>
      )}
    </span>
  );
};

const WavingHand = () => (
  <span
    role="img"
    aria-label="Waving Hand"
    className="wave-emoji inline-block ml-2 text-4xl sm:text-5xl"
  >
    👋
  </span>
);

const Hero = () => {
  const { displayName, typedItems } = usePortfolio();

  return (
    <section className="relative w-full min-h-screen min-h-[100dvh] mx-auto overflow-hidden">
      <div className="absolute inset-0 z-0 sm:opacity-100 opacity-60">
        <Suspense fallback={null}>
          <ComputersCanvas />
        </Suspense>
      </div>

      <div
        className={`absolute inset-x-0 top-[calc(env(safe-area-inset-top,0px)+5.5rem)] sm:top-[120px] bottom-28 sm:bottom-20 z-10 max-w-7xl mx-auto ${styles.paddingX} flex flex-col sm:flex-row items-start gap-3 sm:gap-5 pointer-events-none`}
      >
        <div className="hidden sm:flex flex-col justify-center items-center mt-5">
          <div className="w-5 h-5 rounded-full bg-chat-accent" />
          <div className="w-1 sm:h-80 h-40 violet-gradient" />
        </div>

        <div className="w-full max-w-full">
          <h1 className={`${styles.heroHeadText} text-white leading-tight`}>
            Hi, I&apos;m <span className="text-[#915EFF]">{displayName}</span> <WavingHand />
          </h1>
          <p className={`${styles.heroSubText} mt-2 text-white-100 max-w-xl`}>
            I&apos;m a <TypewriterText texts={typedItems} />
          </p>
        </div>
      </div>

      <div className="absolute bottom-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] sm:bottom-10 z-10 w-full flex justify-center items-center pointer-events-auto">
        <a href="#about" aria-label="Scroll to about section">
          <div className="w-[35px] h-[64px] rounded-3xl border-4 border-secondary flex justify-center items-start p-2">
            <motion.div
              animate={{
                y: [0, 24, 0],
              }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                repeatType: "loop",
              }}
              className="w-3 h-3 rounded-full bg-secondary mb-1"
            />
          </div>
        </a>
      </div>
    </section>
  );
};

export default Hero;
