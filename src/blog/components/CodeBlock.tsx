import { lazy, Suspense } from "react";

const Highlight = lazy(() => import("./Highlight"));

export default function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const plain = (
    <pre>
      <code>{code}</code>
    </pre>
  );
  if (language === "text") return plain;
  return (
    <Suspense fallback={plain}>
      <Highlight language={language} code={code} />
    </Suspense>
  );
}
