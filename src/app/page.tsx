import { Gallery } from "@/components/Gallery";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1>웹 효과 실험실</h1>
        <p>실시간 랩 · Three.js · GLSL 셰이더 · 효과 비교 112개를 React 컴포넌트로 다시 만드는 컬렉션입니다. 카드를 누르면 효과와 조절 패널이 열립니다.</p>
      </header>
      <Gallery />
    </main>
  );
}
