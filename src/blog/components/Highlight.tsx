import Prism from "react-syntax-highlighter/dist/esm/prism-light";
import oneDark from "react-syntax-highlighter/dist/esm/styles/prism/one-dark";
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import yaml from "react-syntax-highlighter/dist/esm/languages/prism/yaml";
import docker from "react-syntax-highlighter/dist/esm/languages/prism/docker";
import nginx from "react-syntax-highlighter/dist/esm/languages/prism/nginx";
import ini from "react-syntax-highlighter/dist/esm/languages/prism/ini";
Prism.registerLanguage("bash", bash);
Prism.registerLanguage("javascript", javascript);
Prism.registerLanguage("tsx", tsx);
Prism.registerLanguage("yaml", yaml);
Prism.registerLanguage("docker", docker);
Prism.registerLanguage("nginx", nginx);
Prism.registerLanguage("ini", ini);
export default function Highlight({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  return (
    <Prism
      style={oneDark}
      language={language === "dockerfile" ? "docker" : language}
    >
      {code}
    </Prism>
  );
}
