/** Text with any ﷺ set a little smaller, so the King Fahd mark sits with the words around it. */
export default function Saw({ text }: { text: string }) {
  if (!text.includes("ﷺ")) return <>{text}</>;
  const parts = text.split("ﷺ");
  return <>{parts.map((p, i) => (<span key={i}>{p}{i < parts.length - 1 && <span className="lit-saw">ﷺ</span>}</span>))}</>;
}
