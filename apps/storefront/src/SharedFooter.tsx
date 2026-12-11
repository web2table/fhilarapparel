import styles from './App.module.css';
import logo from '../../../fhilar1.png';
import socialFacebook from '../../../social-facebook.svg';
import socialTikTok from '../../../social-tiktok.svg';
import socialInstagram from '../../../social-instagram.svg';

export function SharedFooter() {
  return <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><img src={logo} alt="FHILAR" /><span className={styles.footerTagline}>Elevated everyday basics, made for you.</span></a><div className={styles.footerSocialBlock}><p className={styles.followUs}>Follow us</p><nav className={styles.socialLinks} aria-label="Follow FHILAR"><a href="https://www.facebook.com/fhilarapparel" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><img src={socialFacebook} alt="" /></a><a href="https://www.tiktok.com/@fhilarapparel" target="_blank" rel="noreferrer" aria-label="TikTok" title="TikTok"><img src={socialTikTok} alt="" /></a><a href="https://www.instagram.com/fhilarapparel/" target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><img src={socialInstagram} alt="" /></a></nav></div><nav className={styles.footerLegal} aria-label="Legal"><a href="#/account/legal/privacy">Privacy Policy</a><a href="#/account/legal/returns">Return &amp; Refund Policy</a><a href="#/account/legal/terms">Terms &amp; Conditions</a></nav><small>© {new Date().getFullYear()} FHILAR</small></footer>;
}
