import type React from "react";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./App.css";

import { About, Contact, Hero, Navbar } from "./components";
import { PortfolioProvider } from "./context/PortfolioContext";
import { trackActivity } from "./services/activityLogger";

const Education = lazy(() => import("./components/Education"));
const Experience = lazy(() => import("./components/Experience"));
const Tech = lazy(() => import("./components/Tech"));
const Projects = lazy(() => import("./components/Projects"));
const ProjectDetail = lazy(() => import("./components/ProjectDetail"));
const Awards = lazy(() => import("./components/Awards"));
const ChatBot = lazy(() => import("./components/ChatBot"));
const StarsCanvas = lazy(() => import("./components/canvas/Stars"));

const PortfolioHome: React.FC = () => {
  const [showChat, setShowChat] = useState(false);
  const { hash } = useLocation();

  useEffect(() => {
    const schedule =
      typeof requestIdleCallback !== "undefined"
        ? requestIdleCallback
        : (cb: () => void) => setTimeout(cb, 2000);

    const id = schedule(() => setShowChat(true));
    return () => {
      if (typeof cancelIdleCallback !== "undefined" && typeof id === "number") {
        cancelIdleCallback(id);
      }
    };
  }, []);

  useEffect(() => {
    if (!hash) return;

    const targetId = decodeURIComponent(hash.slice(1));
    if (!targetId) return;

    let cancelled = false;
    let rafId = 0;

    const tryScroll = (): boolean => {
      if (cancelled) return true;
      const element = document.getElementById(targetId);
      if (!element) return false;

      rafId = requestAnimationFrame(() => {
        if (!cancelled) {
          element.scrollIntoView({ behavior: "smooth" });
        }
      });
      return true;
    };

    if (tryScroll()) {
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
      };
    }

    const observer = new MutationObserver(() => {
      if (tryScroll()) {
        observer.disconnect();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    const timeoutId = window.setTimeout(() => {
      observer.disconnect();
    }, 5000);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, [hash]);

  return (
    <div className="relative z-0 bg-primary">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-primary focus:rounded-md"
      >
        Skip to content
      </a>
      <div className="div bg-hero-pattern bg-cover bg-no-repeat bg-center">
        <Navbar />
        <Hero />
      </div>
      <main id="main">
        <About />
        <Suspense fallback={null}>
          <Education />
          <Experience />
          <Tech />
          <Projects />
          <Awards />
        </Suspense>
        <div className="div relative z-0">
          <Contact />
          <Suspense fallback={null}>
            <StarsCanvas />
          </Suspense>
        </div>
      </main>
      {showChat && (
        <Suspense fallback={null}>
          <ChatBot />
        </Suspense>
      )}
    </div>
  );
};

const RouteActivityTracker: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    trackActivity({ event: "page_view", path: pathname });
  }, [pathname]);

  return null;
};

const App: React.FC = () => (
  <PortfolioProvider>
    <BrowserRouter>
      <RouteActivityTracker />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<PortfolioHome />} />
          <Route path="/projects/:slug" element={<ProjectDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </PortfolioProvider>
);

export default App;
