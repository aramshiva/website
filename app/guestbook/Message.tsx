import type { Ink } from "@/lib/ink";
import Signature from "./Signature";
import styles from "./guestbook.module.css";

const sizeOf = (text: string) => (text.length <= 16 ? "huge" : text.length <= 60 ? "large" : "plain");

interface Props {
  content: string;
  name: string; // empty when only signed
  when: string;
  ink?: Ink;
  fresh?: boolean;
}

export default function Message({ content, name, when, ink, fresh }: Props) {
  return (
    <>
      <p className={styles.words} data-size={sizeOf(content)}>{content.replaceAll(":heart:", "\u2665\uFE0E")}</p>
      <div className={styles.who}>
        {ink && <Signature ink={ink} fresh={fresh} />}
        {name ? <p className={styles.name}>{name}</p> : <p className={styles.unseen}>Signed by hand</p>}
        <p>{when}</p>
      </div>
    </>
  );
}
