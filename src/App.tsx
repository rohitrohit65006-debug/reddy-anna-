/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

interface Particle {
  id: number;
  size: number;
  left: number;
  duration: number;
  delay: number;
}

const LOGO_URL = '/reddy-anna-logo.jpeg';
const FALLBACK_AVATAR_URL =
  'https://ui-avatars.com/api/?name=REDDY+ANNA&background=25D366&color=fff&size=200';

const WHATSAPP_NUMBER = '917282044597';
const DEFAULT_MESSAGE = 'I want to create ID.';

const getWhatsAppUrl = (message: string = DEFAULT_MESSAGE) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

const whatsappUrl = getWhatsAppUrl();

export default function App() {
  const tiltCardRef = useRef<HTMLDivElement>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const generatedParticles: Particle[] = [];
    for (let i = 0; i < 20; i++) {
      generatedParticles.push({
        id: i,
        size: Math.random() * 8 + 4,
        left: Math.random() * 100,
        duration: Math.random() * 8 + 6,
        delay: Math.random() * 5,
      });
    }
    setParticles(generatedParticles);

    const isDesktopInteractive = () =>
      window.innerWidth > 960 &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const handleMouseMove = (event: MouseEvent) => {
      if (isDesktopInteractive() && tiltCardRef.current) {
        const rotateY = (window.innerWidth / 2 - event.pageX) / 40;
        const rotateX = (window.innerHeight / 2 - event.pageY) / 40;
        tiltCardRef.current.style.transform = `perspective(1000px) translateY(0) scale(1) rotateY(${rotateY}deg) rotateX(${rotateX}deg)`;
      }
    };

    const handleMouseLeave = () => {
      if (isDesktopInteractive() && tiltCardRef.current) {
        tiltCardRef.current.style.transition = 'transform 0.5s ease';
        tiltCardRef.current.style.transform =
          'perspective(1000px) translateY(0) scale(1) rotateY(0deg) rotateX(0deg)';
        setTimeout(() => {
          if (tiltCardRef.current) {
            tiltCardRef.current.style.transition = '';
          }
        }, 500);
      }
    };

    const handleMouseEnter = () => {
      if (isDesktopInteractive() && tiltCardRef.current) {
        tiltCardRef.current.style.transition = '';
      }
    };

    const handleResize = () => {
      if (window.innerWidth > 960) {
        setMobileMenuOpen(false);
      } else if (tiltCardRef.current) {
        tiltCardRef.current.style.transform = '';
      }
    };

    let currentPath = window.location.pathname;
    const handlePopState = () => {
      if (window.location.pathname !== currentPath) {
        currentPath = window.location.pathname;
        if (typeof window.fbq === 'function') {
          window.fbq('track', 'PageView');
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    document.body.addEventListener('mouseleave', handleMouseLeave);
    document.body.addEventListener('mouseenter', handleMouseEnter);
    window.addEventListener('resize', handleResize);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.body.removeEventListener('mouseleave', handleMouseLeave);
      document.body.removeEventListener('mouseenter', handleMouseEnter);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const getCookieValue = (name: string): string | undefined => {
    const prefix = `${name}=`;
    const match = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith(prefix));
    return match ? decodeURIComponent(match.slice(prefix.length)) : undefined;
  };

  const handleWhatsAppClick = () => {
    const eventId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    if (typeof window.fbq === 'function') {
      window.fbq('track', 'Contact', {
        content_name: 'WhatsApp Contact',
        content_category: 'Lead',
      });
      window.fbq(
        'track',
        'Lead',
        {
          content_name: 'WhatsApp Contact',
          content_category: 'Lead',
        },
        { eventID: eventId },
      );
    }

    void fetch('/api/meta/lead', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source: 'whatsapp_click',
        eventId,
        eventSourceUrl: window.location.href,
        fbp: getCookieValue('_fbp'),
        fbc: getCookieValue('_fbc'),
      }),
      keepalive: true,
    }).catch(() => {});
  };

  return (
    <>
      <div className="particles" id="particles">
        {particles.map((particle) => (
          <div
            key={particle.id}
            className="particle"
            style={{
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              left: `${particle.left}%`,
              animationDuration: `${particle.duration}s`,
              animationDelay: `${particle.delay}s`,
            }}
          />
        ))}
      </div>

      <div className="bg-shape shape-1" />
      <div className="bg-shape shape-2" />

      <header>
        <a href="#" className="logo">
          <img
            src={LOGO_URL}
            alt="REDDY ANNA Logo"
            width={35}
            height={35}
            decoding="async"
            onError={(e) => {
              e.currentTarget.src = FALLBACK_AVATAR_URL;
            }}
          />
          <span className="logo-text">REDDY ANNA</span>
        </a>

        <nav>
          <a href="#">
            <i className="fa-solid fa-bolt" /> Features
          </a>
          <a href="#">
            <i className="fa-solid fa-shield-halved" /> Privacy
          </a>
          <a href="#">
            <i className="fa-solid fa-circle-question" /> Help Center
          </a>
          <a href="#">
            <i className="fa-solid fa-newspaper" /> Blog
          </a>
          <a href="#">
            <i className="fa-solid fa-briefcase" /> For Business
          </a>
          <a href="#" className="download-btn">
            <i className="fa-solid fa-download" /> Download
          </a>
        </nav>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          <i className={mobileMenuOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'} />
        </button>

        {mobileMenuOpen && (
          <div className="mobile-nav-drawer">
            <a href="#" onClick={() => setMobileMenuOpen(false)}>
              <i className="fa-solid fa-bolt" /> Features
            </a>
            <a href="#" onClick={() => setMobileMenuOpen(false)}>
              <i className="fa-solid fa-shield-halved" /> Privacy
            </a>
            <a href="#" onClick={() => setMobileMenuOpen(false)}>
              <i className="fa-solid fa-circle-question" /> Help Center
            </a>
            <a href="#" onClick={() => setMobileMenuOpen(false)}>
              <i className="fa-solid fa-newspaper" /> Blog
            </a>
            <a href="#" onClick={() => setMobileMenuOpen(false)}>
              <i className="fa-solid fa-briefcase" /> For Business
            </a>
            <a
              href="#"
              className="download-btn mobile-download-btn"
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className="fa-solid fa-download" /> Download
            </a>
          </div>
        )}
      </header>

      <main>
        <div className="content-card" id="tiltCard" ref={tiltCardRef}>
          <div className="avatar-wrapper">
            <img
              src={LOGO_URL}
              alt="REDDY ANNA Logo"
              className="profile-avatar"
              width={130}
              height={130}
              decoding="async"
              fetchPriority="high"
              onError={(e) => {
                e.currentTarget.src = FALLBACK_AVATAR_URL;
              }}
            />
            <div className="online-dot" />
          </div>

          <div className="contact-name-wrapper">
            <h1 className="contact-name">REDDY ANNA</h1>
            <svg
              aria-label="Verified"
              fill="#0095f6"
              viewBox="0 0 40 40"
              className="verified-badge"
            >
              <path
                fillRule="evenodd"
                d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                clipRule="evenodd"
              />
            </svg>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="open-app-btn"
            id="openAppBtn"
            onClick={handleWhatsAppClick}
          >
            <i className="fa-brands fa-whatsapp" /> Message on WhatsApp
          </a>

          <div className="divider-text" id="dividerText">
            Don't have the app?
          </div>

          <a href="#" className="download-link" id="downloadLink">
            Download it now
          </a>
        </div>
      </main>

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-wa-btn"
        aria-label="Message on WhatsApp"
        title="Message on WhatsApp"
        onClick={handleWhatsAppClick}
      >
        <i className="fa-brands fa-whatsapp" />
      </a>

      <footer>
        <div className="footer-grid">
          <div className="footer-col">
            <h4>What we do</h4>
            <ul>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Features
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Blog
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Security
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> For Business
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Who we are</h4>
            <ul>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> About us
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Careers
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Brand Center
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-chevron-right" /> Privacy
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Use REDDY ANNA</h4>
            <ul>
              <li>
                <a href="#">
                  <i className="fa-brands fa-android" /> Android
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-brands fa-apple" /> iPhone
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-desktop" /> Mac/PC
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-globe" /> REDDY ANNA Web
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Need help?</h4>
            <ul>
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleWhatsAppClick}
                >
                  <i className="fa-solid fa-envelope" /> Contact Us
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-circle-info" /> Help Center
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-mobile-screen" /> Apps
                </a>
              </li>
              <li>
                <a href="#">
                  <i className="fa-solid fa-shield" /> Security Advisories
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div>2026 © REDDY ANNA LLC</div>
          <div className="footer-bottom-links">
            <a href="#">Terms &amp; Privacy Policy</a>
            <a href="#">Sitemap</a>
          </div>
        </div>
      </footer>
    </>
  );
}
