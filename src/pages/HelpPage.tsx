import { HELP_TOPICS } from "../helpContent";

export interface HelpPageProps {
  activeTopicId: string;
  onBack: () => void;
  onOpenTimer: () => void;
}

export function HelpPage({ activeTopicId, onBack, onOpenTimer }: HelpPageProps) {
  return (
    <main className="app-shell help-page">
      <header className="app-header help-header">
        <div>
          <p className="eyebrow">ヘルプ</p>
          <h1>使い方</h1>
        </div>
        <button className="ghost-button" type="button" onClick={onBack}>
          計測へ戻る
        </button>
      </header>

      <section className="help-hero" aria-label="ヘルプ概要">
        <div>
          <p className="eyebrow">Cube Split Timer</p>
          <h2>迷ったらここを見れば大丈夫です。</h2>
          <p>
            計測、履歴、削除、共有、ホーム画面への追加までをまとめています。各画面の「?」からも
            関連項目へ移動できます。
          </p>
        </div>
        <button className="primary-button" type="button" onClick={onOpenTimer}>
          タイマーを開く
        </button>
      </section>

      <nav className="help-topic-nav" aria-label="ヘルプ目次">
        {HELP_TOPICS.map((topic) => (
          <a key={topic.id} href={`#${topic.id}`}>
            {topic.title}
          </a>
        ))}
      </nav>

      <section className="help-topics" aria-label="ヘルプ本文">
        {HELP_TOPICS.map((topic) => (
          <details
            className="help-topic"
            id={topic.id}
            key={topic.id}
            open={topic.id === activeTopicId}
          >
            <summary>{topic.title}</summary>
            <div className="help-topic-body">
              <p>{topic.intro}</p>
              <ul>
                {topic.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              {topic.note && <p className="help-note">{topic.note}</p>}
            </div>
          </details>
        ))}
      </section>
    </main>
  );
}
