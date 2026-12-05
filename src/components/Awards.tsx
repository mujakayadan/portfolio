import { motion, useAnimation, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Autoplay, EffectCoverflow, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { AwardEntry } from "../constants";
import { usePortfolio } from "../context/PortfolioContext";
import { SectionWrapper } from "../hoc";
import { styles } from "../styles";
import { fadeIn } from "../utils/motion";

import "swiper/css";
import "swiper/css/effect-coverflow";
import "swiper/css/pagination";

type AwardCardProps = AwardEntry;

const AwardCard = ({ title, icon, type, date, description }: AwardCardProps) => (
  <div className="certification-card bg-tertiary p-6 rounded-2xl w-full h-full flex flex-col justify-between no-select">
    <div>
      <div className="relative w-full h-[50px] mb-4">
        <img src={icon} alt={title} className="w-auto h-full object-contain no-select" />
      </div>
      <h3 className="text-white font-bold text-[20px] mb-2 no-select">{title}</h3>
      <p className="text-secondary text-[12px] mb-1 no-select">{type}</p>
      <p className="text-secondary text-[12px] mb-3 no-select">{date}</p>
      <p className="text-white-100 text-[12px] tracking-wider no-select">{description}</p>
    </div>
  </div>
);

const Awards = () => {
  const { awards } = usePortfolio();
  const [isMobile, setIsMobile] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });
  const mainControls = useAnimation();

  useEffect(() => {
    if (isInView) {
      mainControls.start("visible");
    }
  }, [isInView, mainControls]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => {
      window.removeEventListener("resize", checkMobile);
    };
  }, []);

  return (
    <div ref={sectionRef}>
      <motion.div
        initial="hidden"
        animate={mainControls}
        variants={{
          hidden: { opacity: 0, y: -20 },
          visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
        }}
      >
        <p className={`${styles.sectionSubText} text-center`}>Continuous Learning</p>
      </motion.div>

      <motion.div
        initial="hidden"
        animate={mainControls}
        variants={{
          hidden: { opacity: 0, y: -20 },
          visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
        }}
      >
        <h2 className={`${styles.sectionHeadText} text-center`}>Awards</h2>
      </motion.div>

      <motion.div
        variants={fadeIn("up", "spring", 0.5, 0.75)}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.25 }}
        className="mt-20 flex flex-col items-center"
      >
        <Swiper
          effect={isMobile ? undefined : "coverflow"}
          grabCursor
          centeredSlides
          slidesPerView={1}
          spaceBetween={isMobile ? 20 : 0}
          coverflowEffect={{
            rotate: 50,
            stretch: 0,
            depth: 100,
            modifier: 1,
            slideShadows: false,
          }}
          pagination={{
            clickable: true,
          }}
          modules={[EffectCoverflow, Pagination, Autoplay]}
          className="mySwiper"
          autoplay={{
            delay: 3000,
            disableOnInteraction: false,
          }}
          breakpoints={{
            640: {
              slidesPerView: 1,
              centeredSlides: true,
            },
            768: {
              slidesPerView: 1,
              centeredSlides: true,
              spaceBetween: 30,
            },
            1024: {
              slidesPerView: 3,
              centeredSlides: true,
              spaceBetween: 0,
            },
          }}
        >
          {awards.map((certification) => (
            <SwiperSlide key={`${certification.title}-${certification.date}`}>
              <AwardCard {...certification} />
            </SwiperSlide>
          ))}
        </Swiper>
      </motion.div>

      <div className="swiper-styles">
        <style>{`
          .mySwiper {
            width: 100%;
            padding-top: 50px;
            padding-bottom: 50px;
          }
          .swiper-slide {
            background-position: center;
            background-size: cover;
            width: 280px;
            height: 380px;
          }
          .swiper-slide-active {
            transform: scale(1.1) !important;
          }
          .swiper-slide img {
            display: block;
            width: 100%;
          }
          .swiper-pagination-bullet {
            background: #915eff;
          }
          .certification-card {
            background-color: rgba(30, 30, 60, 0.8);
            backdrop-filter: blur(10px);
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
            border: 1px solid rgba(255, 255, 255, 0.18);
            transition: all 0.3s ease-in-out;
          }
          .black-gradient {
            background: #000000;
            background: -webkit-linear-gradient(to right, #434343, #000000);
            background: linear-gradient(to right, #434343, #000000);
          }
          @media (max-width: 768px) {
            .swiper-slide {
              width: 90vw;
              max-width: 300px;
              height: auto;
              min-height: 340px;
              opacity: 1 !important;
              transform: scale(1) !important;
            }
            .swiper-slide-active {
              transform: scale(1) !important;
            }
            .mySwiper {
              padding-left: 5vw;
              padding-right: 5vw;
            }
            .certification-card {
              background-color: rgba(30, 30, 60, 0.8);
              box-shadow: 0 4px 16px 0 rgba(31, 38, 135, 0.37);
            }
            .swiper-slide-next,
            .swiper-slide-prev {
              opacity: 0 !important;
              visibility: hidden;
            }
          }
        `}</style>
      </div>
    </div>
  );
};

export default SectionWrapper(Awards, "awards");
