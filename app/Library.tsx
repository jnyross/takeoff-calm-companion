"use client";

import { useCallback, useEffect, useState } from "react";
import { articles } from "./library";

export default function Library() {
  const [openId, setOpenId] = useState<string | null>(null);
  const index = articles.findIndex(item => item.id === openId);
  const article = index === -1 ? null : articles[index];

  const close = useCallback(() => setOpenId(null), []);

  useEffect(() => {
    if (!article) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [article, close]);

  return (
    <section className="library">
      <div className="live-heading">
        <div><p className="eyebrow">READ WHILE YOU WAIT</p><h2>Understand it, and it gets smaller</h2></div>
      </div>
      <p className="library-intro">Short, honest reads on why flying works the way it does. They are stored on your phone, so they open with no signal at all.</p>
      <div className="library-grid">
        {articles.map(item => (
          <button key={item.id} className="library-card" onClick={() => setOpenId(item.id)}>
            <span className="library-minutes">{item.minutes} min read</span>
            <strong>{item.title}</strong>
            <small>{item.tagline}</small>
          </button>
        ))}
      </div>

      {article && (
        <div className="reader" role="dialog" aria-modal="true" aria-label={article.title}>
          <div className="reader-panel" key={article.id}>
            <header className="reader-head">
              <div>
                <p className="eyebrow">{article.minutes} MIN READ · {index + 1} OF {articles.length}</p>
                <h2>{article.title}</h2>
              </div>
              <button className="reader-close" onClick={close} aria-label="Close article">✕</button>
            </header>
            <div className="reader-body">
              {article.sections.map(section => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  {section.paragraphs.map(text => <p key={text.slice(0, 48)}>{text}</p>)}
                </section>
              ))}
              <div className="reader-nav">
                {index > 0
                  ? <button onClick={() => setOpenId(articles[index - 1].id)}>← {articles[index - 1].title}</button>
                  : <button onClick={close}>Back to companion</button>}
                {index < articles.length - 1
                  ? <button onClick={() => setOpenId(articles[index + 1].id)}>{articles[index + 1].title} →</button>
                  : <button onClick={close}>Done reading</button>}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
