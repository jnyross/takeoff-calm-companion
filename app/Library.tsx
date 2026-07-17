"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { articles, explainers, films } from "./library-content";
import { Figure } from "./Diagrams";
import { scenes } from "./Explainers";

type Overlay =
  | { kind: "hub" }
  | { kind: "article"; id: string; fromHub: boolean }
  | { kind: "explainer"; id: string; fromHub: boolean }
  | null;

export default function Library({ offlineReady }: { offlineReady: boolean }) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isOpen = overlay !== null;

  const back = useCallback(() => {
    setOverlay(current => (current && current.kind !== "hub" && current.fromHub ? { kind: "hub" } : null));
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const section = sectionRef.current;
    const main = section?.closest("main");
    const inertTargets: HTMLElement[] = [];
    if (main) {
      for (const child of Array.from(main.children)) {
        if (child !== section && child instanceof HTMLElement) inertTargets.push(child);
      }
    }
    if (contentRef.current) inertTargets.push(contentRef.current);
    const previousStates = inertTargets.map(target => ({
      target,
      hadInert: target.hasAttribute("inert"),
      ariaHidden: target.getAttribute("aria-hidden")
    }));
    for (const target of inertTargets) {
      target.setAttribute("inert", "");
      target.setAttribute("aria-hidden", "true");
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        back();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      for (const { target, hadInert, ariaHidden } of previousStates) {
        if (!hadInert) target.removeAttribute("inert");
        if (ariaHidden === null) target.removeAttribute("aria-hidden");
        else target.setAttribute("aria-hidden", ariaHidden);
      }
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [isOpen, back]);

  useEffect(() => {
    if (!overlay) return;
    dialogRef.current?.querySelector<HTMLElement>(".reader-close")?.focus();
  }, [overlay]);

  const articleIndex = overlay?.kind === "article" ? articles.findIndex(item => item.id === overlay.id) : -1;
  const article = articleIndex === -1 ? null : articles[articleIndex];
  const explainer = overlay?.kind === "explainer" ? explainers.find(item => item.id === overlay.id) ?? null : null;
  const fromHub = overlay !== null && overlay.kind !== "hub" && overlay.fromHub;

  const featuredReads = [articles[1], articles[3]];
  const featuredExplainer = explainers[0];

  return (
    <section className="library" ref={sectionRef}>
      <div className="library-content" ref={contentRef}>
        <div className="live-heading">
          <div><p className="eyebrow">READ WHILE YOU WAIT</p><h2>Understand it, and it gets smaller</h2></div>
        </div>
        <p className="library-intro">{offlineReady
          ? "A library of calm, honest explanations — written, visual and film. Reads and animations are stored on your phone and open with no signal; film picks need the internet."
          : "A library of calm, honest explanations — written, visual and film. Reads and animations become available without a signal once the status above says Offline ready; film picks always need the internet."}</p>
        <div className="library-grid">
          {featuredReads.map(item => (
            <button key={item.id} className="library-card" onClick={() => setOverlay({ kind: "article", id: item.id, fromHub: false })}>
              <span className="library-minutes">{item.minutes} min read</span>
              <strong>{item.title}</strong>
              <small>{item.tagline}</small>
            </button>
          ))}
          <button className="library-card" onClick={() => setOverlay({ kind: "explainer", id: featuredExplainer.id, fromHub: false })}>
            <span className="library-minutes">Animated · offline</span>
            <strong>{featuredExplainer.title}</strong>
            <small>{featuredExplainer.tagline}</small>
          </button>
          <button className="library-card more" onClick={() => setOverlay({ kind: "hub" })}>
            <span className="library-minutes">Full library</span>
            <strong>Browse everything</strong>
            <small>{articles.length} reads · {explainers.length} animations · {films.length} film picks</small>
          </button>
        </div>
      </div>

      {overlay?.kind === "hub" && (
        <div className="reader" role="dialog" aria-modal="true" aria-label="Library" ref={dialogRef}>
          <div className="reader-panel" key="hub">
            <header className="reader-head">
              <div>
                <p className="eyebrow">EVERYTHING IN ONE PLACE</p>
                <h2>Library</h2>
              </div>
              <button className="reader-close" onClick={() => setOverlay(null)} aria-label="Close library">✕</button>
            </header>
            <div className="reader-body">
              <p className="hub-note">{offlineReady
                ? "Reads and animations are stored on your phone and open with no signal. Film picks are external links and need an internet connection."
                : "Keep this page open until the status above says Offline ready before relying on these reads and animations without a signal. Film picks always need an internet connection."}</p>
              <div className="hub-group">
                <h3>WRITTEN · WORKS OFFLINE</h3>
                {articles.map(item => (
                  <button key={item.id} className="hub-row" onClick={() => setOverlay({ kind: "article", id: item.id, fromHub: true })}>
                    <span className="hub-meta">{item.minutes} min read</span>
                    <strong>{item.title}</strong>
                    <small>{item.tagline}</small>
                  </button>
                ))}
              </div>
              <div className="hub-group">
                <h3>ANIMATED · WORKS OFFLINE</h3>
                {explainers.map(item => (
                  <button key={item.id} className="hub-row" onClick={() => setOverlay({ kind: "explainer", id: item.id, fromHub: true })}>
                    <span className="hub-meta">Half-minute loop</span>
                    <strong>{item.title}</strong>
                    <small>{item.tagline}</small>
                  </button>
                ))}
              </div>
              <div className="hub-group">
                <h3>FILMS &amp; COURSES · NEEDS INTERNET</h3>
                {films.map(item => (
                  <a key={item.url} className="hub-row" href={item.url} target="_blank" rel="noreferrer">
                    <span className="hub-meta">{item.source} · external link</span>
                    <strong>{item.title}</strong>
                    <small>{item.blurb}</small>
                  </a>
                ))}
                <p className="hub-note">These open in your browser and need an internet connection. They are independent creators and organisations that many nervous flyers find genuinely helpful; this app simply points to them.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {article && overlay?.kind === "article" && (
        <div className="reader" role="dialog" aria-modal="true" aria-label={article.title} ref={dialogRef}>
          <div className="reader-panel" key={article.id}>
            <header className="reader-head">
              <div>
                <p className="eyebrow">{article.minutes} MIN READ · {articleIndex + 1} OF {articles.length}</p>
                <h2>{article.title}</h2>
              </div>
              <button className="reader-close" onClick={back} aria-label="Close article">✕</button>
            </header>
            <div className="reader-body">
              {article.sections.map(section => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  {section.paragraphs.map(text => <p key={text.slice(0, 48)}>{text}</p>)}
                  {section.figure && <Figure id={section.figure} />}
                </section>
              ))}
              <div className="reader-nav">
                {articleIndex > 0
                  ? <button onClick={() => setOverlay({ kind: "article", id: articles[articleIndex - 1].id, fromHub })}>← {articles[articleIndex - 1].title}</button>
                  : <button onClick={back}>{fromHub ? "Back to library" : "Back to companion"}</button>}
                {articleIndex < articles.length - 1
                  ? <button onClick={() => setOverlay({ kind: "article", id: articles[articleIndex + 1].id, fromHub })}>{articles[articleIndex + 1].title} →</button>
                  : <button onClick={back}>Done reading</button>}
              </div>
            </div>
          </div>
        </div>
      )}

      {explainer && overlay?.kind === "explainer" && (
        <div className="reader" role="dialog" aria-modal="true" aria-label={explainer.title} ref={dialogRef}>
          <div className="reader-panel" key={explainer.id}>
            <header className="reader-head">
              <div>
                <p className="eyebrow">ANIMATED · WORKS OFFLINE</p>
                <h2>{explainer.title}</h2>
              </div>
              <button className="reader-close" onClick={back} aria-label="Close animation">✕</button>
            </header>
            <div className="reader-body">
              {scenes[explainer.id]}
              <p className="hub-note">{explainer.blurb}</p>
              <div className="reader-nav">
                <button onClick={back}>{fromHub ? "Back to library" : "Back to companion"}</button>
                {explainers.filter(item => item.id !== explainer.id).slice(0, 1).map(item => (
                  <button key={item.id} onClick={() => setOverlay({ kind: "explainer", id: item.id, fromHub })}>{item.title} →</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
