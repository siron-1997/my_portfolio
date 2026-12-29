'use client';

import React from 'react';
import Link from 'next/link';

type Props = React.PropsWithChildren<{
  ready: boolean;
  title: string;
  description?: string;
  /** 失敗時の表示を差し替える場合に指定する。 */
  fallback?: React.ReactNode;
}>;

// Canvas の初期化に失敗して例外が伝わらない場合も待ち続けない。
export default class SceneBoundary extends React.Component<Props> {
  state = { failed: false };
  private timer?: number;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidMount() {
    if (!this.props.ready) {
      this.timer = window.setTimeout(
        () => this.setState({ failed: true }),
        30000,
      );
    }
  }

  componentDidUpdate() {
    if (this.props.ready || this.state.failed) window.clearTimeout(this.timer);
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <section
        style={{
          maxWidth: 720,
          margin: 'auto',
          padding: '20vh 24px 10vh',
          lineHeight: 1.8,
        }}
      >
        <h1>{this.props.title}</h1>
        <p>{this.props.description}</p>
        <p role="alert">
          3D表示を開始できませんでした。通信環境やブラウザの設定をご確認ください。
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ padding: '8px 16px', marginRight: 24 }}
        >
          再読み込み
        </button>
        <Link href="/works" style={{ textDecoration: 'underline' }}>
          作品一覧を見る
        </Link>
      </section>
    );
  }
}
