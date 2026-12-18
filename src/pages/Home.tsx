import { useMemo, useState } from "react";

import {
  FiArrowDownRight,
  FiTerminal,
  FiBox,
  FiGlobe,
  FiClipboard,
  FiArrowUpRight,
  FiCode,
  FiCpu,
  FiDatabase,
  FiGithub,
  FiLayers,
  FiMail,
  FiMenu,
  FiServer,
  FiSmartphone,
  FiX,
} from "react-icons/fi";
import OrderDemo from "./OrderDemo";
import {
  SiReact,
  SiNodedotjs,
  SiTypescript,
  SiMongodb,
  SiPython,
} from "react-icons/si";
import SEO from "../components/SEO/SEO";
import { FiLinkedin, FiFacebook, FiInstagram } from "react-icons/fi";
import { blogs } from "../blog";
import { projects } from "../data/projects";
import { certificates } from "../data/certificates";
import styles from "./Home.module.css";

const navLinks = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Expertise", href: "#expertise" },

  { label: "Articles", href: "#articles" },
  { label: "Practice Lab", href: "/practice" },
];

const projectTabs = [
  { id: "all", label: "All work" },
  { id: "products", label: "Products" },
  { id: "mobile-apps", label: "Mobile apps" },
  { id: "websites", label: "Websites" },
];

const experience = [
  {
    company: "Desk Work Solution",
    role: "Full Stack Developer",
    period: "Sep 2023 — Present",
    description:
      "Building and maintaining production web and mobile products, backend services, business workflows and third-party integrations.",
  },
  {
    company: "Cubic · Remote",
    role: "MERN Stack Developer",
    period: "Aug 2023 — Dec 2023",
    description:
      "Worked across React and Node.js features with a focus on reliable APIs, application performance and maintainable delivery.",
  },
  {
    company: "Native Brain",
    role: "Frontend Developer",
    period: "Jan 2023 — Feb 2023",
    description:
      "Translated product designs into responsive React interfaces and reusable frontend components.",
  },
];

const expertise = [
  {
    icon: FiCode,
    title: "Frontend Engineering",
    description:
      "Fast, accessible interfaces with strong component architecture.",
    skills: ["React", "TypeScript", "Redux", "Framer Motion"],
  },
  {
    icon: FiServer,
    title: "Backend & APIs",
    description:
      "Secure application services, integrations and scalable REST APIs.",
    skills: ["Node.js", "Express", "REST", "Auth"],
  },
  {
    icon: FiSmartphone,
    title: "Mobile Development",
    description:
      "Production-focused cross-platform experiences and native integrations.",
    skills: ["React Native", "Android", "Native Modules"],
  },
  {
    icon: FiDatabase,
    title: "Data & Architecture",
    description:
      "Practical data models and systems designed for real workflows.",
    skills: ["MongoDB", "PostgreSQL", "System Design"],
  },
  {
    icon: FiCpu,
    title: "AI Integration",
    description:
      "AI-assisted features, OCR workflows and intelligent automation.",
    skills: ["Python", "OpenAI APIs", "Automation"],
  },
  {
    icon: FiLayers,
    title: "Delivery & DevOps",
    description:
      "Deployment-aware engineering with performance and reliability in mind.",
    skills: ["AWS", "Docker", "CI/CD", "Linux"],
  },
];

const developerUtilities = [
  {
    name: "Node.js Backend Template",
    package: "nodejs-templete",
    type: "Public starter",
    description:
      "Reusable Express backend foundation with MongoDB, authentication, uploads and environment configuration.",
    tech: ["Express", "Mongoose", "JWT", "Multer"],
    href: "https://github.com/ghulamyaseen778/nodejs-templete",
  },
  {
    name: "Node Server Starter",
    package: "Server-with-nodejs",
    type: "Public starter",
    description:
      "A compact Node.js + Express + MongoDB server starter for fast API experiments and small services.",
    tech: ["Node.js", "Express", "Mongoose", "CORS"],
    href: "https://github.com/ghulamyaseen778/Server-with-nodejs",
  },
  {
    name: "React + Express CRUD Starter",
    package: "nodejs-post-app",
    type: "Full-stack utility",
    description:
      "A reusable CRUD learning foundation combining React, Redux, Material UI and a Node/Express workflow.",
    tech: ["React", "Redux", "MUI", "Express"],
    href: "https://github.com/ghulamyaseen778/curd-operation-with-expressjs-and-reactjs",
  },
];

const aiSystems = [
  {
    icon: FiDatabase,
    title: "Document OCR & Data Extraction",
    type: "Vision / OCR pipeline",
    description:
      "I check image quality before reading a document, then clean up names, dates and addresses for review.",
    stack: ["Python", "OCR", "Image Processing", "REST"],
  },
  {
    icon: FiSmartphone,
    title: "Face Verification & Liveness",
    type: "Mobile AI integration",
    description:
      "I connect the React Native camera to native liveness checks and guide users through retakes.",
    stack: ["React Native", "Android", "Native SDKs", "Liveness"],
  },
  {
    icon: FiCpu,
    title: "LLM Application Integration",
    type: "Generative AI systems",
    description:
      "I use structured prompts to turn questions about business data into reports people can check.",
    stack: ["OpenAI APIs", "Node.js", "Python", "Automation"],
  },
];

const github = "https://github.com/ghulamyaseen778";
const email = "muhammadyaseen3294@gmail.com";

export default function Home() {
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const work = useMemo(
    () => projects.filter((p) => tab === "all" || p.category === tab),
    [tab],
  );
  return (
    <>
      <SEO />
      <div className={styles.shell} id="home">
        <header
          className={styles.header}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <a
            className={styles.brand}
            href="#home"
            onClick={() => setOpen(false)}
          >
            <FiTerminal /> ghulamyaseen<span>.site</span>
          </a>
          <nav id="navigation" aria-label="Primary" data-open={open}>
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <a
            className={styles.contact}
            href="#contact"
            onClick={() => setOpen(false)}
          >
            Contact <FiArrowUpRight />
          </a>
          <button
            className={styles.menu}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <FiX /> : <FiMenu />}
          </button>
        </header>
        <main onClick={() => setOpen(false)}>
          <div className={styles.hero}>
            <div>
              <span className={styles.label}>
                Pakistan · Open to remote work
              </span>
              <h1>
                Ghulam Yaseen<span>.</span>
              </h1>
              <h2>Full Stack &amp; Mobile Developer</h2>
              <p>
                I build retail systems, mobile apps and the APIs behind them. I
                also write about MongoDB and deploying Node.js services on
                Linux.
              </p>
              <div className={styles.actions}>
                <a className={styles.primary} href="#work">
                  View projects <FiArrowDownRight />
                </a>
                <a href={github}>
                  <FiGithub /> GitHub
                </a>
              </div>
            </div>
            <OrderDemo />
          </div>
          <div className={styles.stack} aria-label="Core technologies">
            <span>
              <SiReact color="#65d7fc" /> React
            </span>
            <span>
              <SiTypescript color="#579df0" /> TypeScript
            </span>
            <span>
              <SiNodedotjs color="#80c776" /> Node.js
            </span>
            <span>
              <SiMongodb color="#53c87d" /> MongoDB
            </span>
            <span>
              <FiSmartphone color="#9cb5ff" /> React Native
            </span>
            <span>
              <SiPython color="#f2cb64" /> Python
            </span>
          </div>
          <section id="work">
            <div className={styles.heading}>
              <h2>Selected projects</h2>
              <div
                className={styles.filters}
                role="group"
                aria-label="Filter projects"
              >
                {projectTabs.map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={tab === t.id}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.projects}>
              {work.map((p) => {
                const Icon = {
                  products: FiBox,
                  "mobile-apps": FiSmartphone,
                  websites: FiGlobe,
                }[p.category];
                return (
                  <a
                    key={p.slug}
                    className={styles.project}
                    href={"/projects/" + p.slug}
                  >
                    <div className={styles.projectTop}>
                      <span>
                        {p.slug === "apparel-complaint-system" ? (
                          <FiClipboard />
                        ) : (
                          <Icon />
                        )}
                      </span>
                      <small>{p.year}</small>
                      <FiArrowUpRight />
                    </div>
                    <h3>{p.title}</h3>
                    <p>{p.description}</p>
                    <div className={styles.tags}>
                      {p.tech.slice(0, 4).map((t) => (
                        <small key={t}>{t}</small>
                      ))}
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
          <section className={styles.split} id="about">
            <h2>About me</h2>
            <div>
              <p>
                I’m Muhammad Ghulam Yaseen. I’ve spent the last three years
                working on the screens people use, the APIs behind them and the
                servers they run on.
              </p>
              <p>
                I like to start with a question someone using the product might
                ask. If two cashiers sell the last item at the same time, whose
                invoice goes through? That question shapes the database update,
                the API response and the message at checkout.
              </p>
              <div className={styles.social}>
                <a
                  href="https://www.linkedin.com/in/gyaseen/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  title="LinkedIn"
                >
                  <FiLinkedin />
                </a>
                <a
                  href="https://www.facebook.com/muhammad.yaseenattari.96"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  title="Facebook"
                >
                  <FiFacebook />
                </a>
                <a
                  href="https://www.instagram.com/ghulamyaseen7043/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  title="Instagram"
                >
                  <FiInstagram />
                </a>
                <a
                  href="https://github.com/ghulamyaseen778"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                  title="GitHub"
                >
                  <FiGithub />
                </a>
              </div>
            </div>
          </section>
          <section id="experience" className={styles.split}>
            <h2>Experience</h2>
            <div>
              {experience.map((e) => (
                <article key={e.company}>
                  <small>{e.period}</small>
                  <h3>
                    {e.role} · {e.company}
                  </h3>
                  <p>{e.description}</p>
                </article>
              ))}
            </div>
          </section>
          <section id="expertise">
            <h2>Expertise</h2>
            <div className={styles.grid}>
              {expertise.map(({ icon: Icon, title, skills }) => (
                <article key={title}>
                  <Icon />
                  <h3>{title}</h3>
                  <p>{skills.join(" · ")}</p>
                </article>
              ))}
            </div>
          </section>
          <section id="ai-systems">
            <h2>AI in my apps</h2>
            <div className={styles.grid}>
              {aiSystems.map((item) => (
                <article key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <small>{item.stack.join(" · ")}</small>
                </article>
              ))}
            </div>
          </section>
          <section id="packages">
            <h2>Open source</h2>
            <div className={styles.grid}>
              {developerUtilities.map((item) => (
                <a href={item.href} key={item.href}>
                  <FiGithub />
                  <h3>
                    {item.name} <FiArrowUpRight />
                  </h3>
                  <p>{item.description}</p>
                  <small>{item.tech.join(" · ")}</small>
                </a>
              ))}
            </div>
          </section>
          <section id="certifications">
            <h2>Certifications</h2>
            <div className={styles.grid}>
              {certificates.map((c) => (
                <article key={c.id}>
                  <small>
                    {c.organization} · {c.date}
                  </small>
                  <h3>{c.title}</h3>
                  <p>{c.skills.join(" · ")}</p>
                </article>
              ))}
            </div>
          </section>
          <section id="articles">
            <div className={styles.heading}>
              <h2>Engineering notes</h2>
              <a href="/blog">
                All articles <FiArrowUpRight />
              </a>
            </div>
            <a href="/practice" className={styles.lab}>
              <FiCode />
              <div>
                <h3>Practice Lab</h3>
                <p>
                  Build a MongoDB query, test a deployment or try a quiz from
                  any of my {blogs.length} guides.
                </p>
              </div>
              <FiArrowUpRight />
            </a>
            {blogs.map((b) => (
              <a key={b.slug} className={styles.note} href={"/blog/" + b.slug}>
                <small>{b.category}</small>
                <h3>{b.title}</h3>
                <small>{b.readTime}</small>
                <FiArrowUpRight />
              </a>
            ))}
          </section>
          <section id="contact" className={styles.split}>
            <h2>Get in touch</h2>
            <div>
              <p>
                I’m based in Pakistan and open to remote work. Tell me what
                you’re building and where you could use a hand.
              </p>
              <div className={styles.actions}>
                <a href={"mailto:" + email}>
                  <FiMail />
                  {email}
                </a>
                <a href={github}>
                  <FiGithub /> @ghulamyaseen778
                </a>
              </div>
            </div>
          </section>
        </main>
        <footer>
          <span>© {new Date().getFullYear()} Muhammad Ghulam Yaseen</span>
          <a href="#home">Back to top ↑</a>
        </footer>
      </div>
    </>
  );
}
