import { FiFacebook, FiGithub, FiInstagram, FiLinkedin } from "react-icons/fi";
import styles from "./SocialLinks.module.css";

const profiles = [
  { name: "Facebook", href: "https://www.facebook.com/muhammad.yaseenattari.96", Icon: FiFacebook },
  { name: "Instagram", href: "https://www.instagram.com/ghulamyaseen7043/", Icon: FiInstagram },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/gyaseen/", Icon: FiLinkedin },
  { name: "GitHub", href: "https://github.com/ghulamyaseen778", Icon: FiGithub },
];

export default function SocialLinks({ standalone = false }) {
  return (
    <div className={standalone ? styles.strip : styles.icons} role="group" aria-label="Social profiles">
      {standalone && <span>Connect with me</span>}
      {profiles.map(({ name, href, Icon }) => (
        <a key={name} href={href} target="_blank" rel="noopener noreferrer"
          aria-label={name} title={name}>
          <Icon aria-hidden="true" size={20} />
        </a>
      ))}
    </div>
  );
}
