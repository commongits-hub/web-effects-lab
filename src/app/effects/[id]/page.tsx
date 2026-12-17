import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { EffectView } from "@/components/EffectView";
import { effects, effectsById, FAMILIES } from "@/effects/registry";
import styles from "../../page.module.css";

export function generateStaticParams() {
  return effects.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const meta = effectsById.get((await params).id);
  return { title: meta ? `${meta.title} · 웹 효과 실험실` : "웹 효과 실험실" };
}

export default async function EffectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meta = effectsById.get(id);
  if (!meta) notFound();
  const family = FAMILIES.find((f) => f.id === meta.family)?.label;

  return (
    <main className={styles.main}>
      <Link href="/" className={styles.back}>
        ← 전체 목록
      </Link>
      <header className={styles.header}>
        <h1>{meta.title}</h1>
        <p>{meta.description}</p>
      </header>
      <div className={styles.meta}>
        <span>{family}</span>
        {meta.code && <span>기법 {meta.code}</span>}
        <span>{meta.status === "ready" ? "구현됨" : "구현 예정"}</span>
        {meta.source && (
          <a href={meta.source.url} target="_blank" rel="noopener noreferrer">
            참고: {meta.source.label}
            {meta.source.license ? ` (${meta.source.license})` : ""}
          </a>
        )}
      </div>
      <EffectView id={meta.id} />
    </main>
  );
}
