import styles from './App.module.css';
import logo from '../../../fhilar1.png';

export function App() {
  return (
    <main className={styles.page}>
      <p className={styles.eyebrow}>A considered wardrobe</p>
      <img className={styles.logo} src={logo} alt="FHILAR" />
      <p className={styles.intro}>The storefront foundation is being thoughtfully prepared.</p>
      <span className={styles.status}>Coming into view · 01</span>
    </main>
  );
}
