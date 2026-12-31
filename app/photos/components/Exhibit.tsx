import { monthOf } from "@/lib/date";
import type { Details } from "@/lib/flickr";
import styles from "../gallery.module.css";

interface Props {
  title: string;
  taken: string;
  ratio: number;
  details?: Details | null;
  picture: React.ReactNode;
  children: React.ReactNode;
}

export default function Exhibit({ title, taken, ratio, details, picture, children }: Props) {
  const lines = [monthOf(taken), details?.camera, details?.lens, details?.settings.join(", ")].filter(Boolean);
  return (
    <div className={styles.single} style={{ "--ratio": ratio } as React.CSSProperties}>
      <div className={styles.picture}>{picture}</div>
      <div className={styles.label}>
        <h1 className={styles.title}>{title || "Untitled"}</h1>
        {details?.description && <p>{details.description}</p>}
        <p>
          {lines.map((line) => (
            <span key={line} style={{ display: "block" }}>{line}</span>
          ))}
        </p>
        <nav aria-label="Photos">{children}</nav>
      </div>
    </div>
  );
}
