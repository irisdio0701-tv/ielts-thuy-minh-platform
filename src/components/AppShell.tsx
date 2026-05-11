import Link from "next/link";
import {
  studentNavigation,
  teacherNavigation,
} from "@/modules/shared/navigation";
import { uiText } from "@/modules/shared/uiText";

const mobileStudentLinks = studentNavigation.filter((item) =>
  ["/dashboard", "/question-bank", "/practice", "/study-plan", "/notifications"].includes(item.href),
);

type NavigationItem = {
  href: string;
  label: string;
  icon: string;
};

type NavigationGroup = {
  title: string;
  icon: string;
  items: NavigationItem[];
  defaultOpen?: boolean;
};

function pick(items: NavigationItem[], hrefs: string[]) {
  const itemByHref = new Map(items.map((item) => [item.href, item]));
  return hrefs
    .map((href) => itemByHref.get(href))
    .filter((item): item is NavigationItem => Boolean(item));
}

const studentGroups: NavigationGroup[] = [
  {
    title: uiText.navigation.studentHome,
    icon: "01",
    defaultOpen: true,
    items: pick(studentNavigation, [
      "/dashboard",
      "/ielts-general-online",
      "/study-plan",
      "/analytics",
      "/notifications",
    ]),
  },
  {
    title: uiText.navigation.ieltsPractice,
    icon: "05",
    defaultOpen: true,
    items: pick(studentNavigation, [
      "/question-bank",
      "/practice",
      "/practice-queue",
      "/mock-test",
      "/mock-test/advanced",
    ]),
  },
  {
    title: uiText.navigation.skills,
    icon: "08",
    items: pick(studentNavigation, [
      "/reading-lab",
      "/listening-lab",
      "/writing-correction",
      "/writing-studio",
      "/speaking-examiner",
      "/speaking-lab",
      "/vocabulary",
    ]),
  },
  {
    title: uiText.navigation.classesAndSupport,
    icon: "24",
    items: pick(studentNavigation, [
      "/book-library",
      "/classes",
      "/assignments",
      "/booking",
      "/support",
    ]),
  },
];

const teacherGroups: NavigationGroup[] = [
  {
    title: uiText.navigation.teacherHome,
    icon: "T1",
    defaultOpen: true,
    items: pick(teacherNavigation, [
      "/teacher",
      "/teacher/review-queue",
      "/review-center/teacher-feedback",
    ]),
  },
  {
    title: uiText.navigation.classTracking,
    icon: "T4",
    items: pick(teacherNavigation, [
      "/teacher/analytics",
      "/admin/courses",
      "/booking",
      "/assignments",
    ]),
  },
];

function NavigationSection({
  title,
  groups,
}: {
  title: "Student" | "Teacher";
  groups: NavigationGroup[];
}) {
  return (
    <section className="nav-section" aria-labelledby={`nav-${title.toLowerCase()}`}>
      <p className="nav-section-title" id={`nav-${title.toLowerCase()}`}>
        <span>{title}</span>
      </p>
      <div className="nav-group-list">
        {groups.map((group) => (
          <details className="nav-group" key={group.title} open={group.defaultOpen}>
            <summary className="nav-group-summary">
              <span className="nav-icon" aria-hidden="true">
                {group.icon}
              </span>
              <span className="nav-group-title">{group.title}</span>
              <span className="nav-chevron" aria-hidden="true" />
            </summary>
            <nav className="nav-subnav" aria-label={`${title} ${group.title}`}>
              {group.items.map((item) => (
                <Link className="nav-link" href={item.href} key={item.href}>
                  <span className="nav-dot" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>
          </details>
        ))}
      </div>
    </section>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {uiText.navigation.skipToContent}
      </a>

      <aside className="sidebar" aria-label="IELTS THÙY MINH navigation">
        <Link className="brand" href="/ielts-general-online">
          <span className="brand-mark brand-logo-photo" aria-hidden="true" />
          <span className="brand-copy">
            <span className="brand-title">{uiText.brand.name}</span>
            <span className="brand-note">{uiText.brand.promise}</span>
          </span>
        </Link>

        <div className="sidebar-scroll">
          <NavigationSection title="Student" groups={studentGroups} />
          <NavigationSection title="Teacher" groups={teacherGroups} />
        </div>

        <div className="sidebar-promise" aria-label="IELTS THÙY MINH promise">
          <span className="sidebar-shell" aria-hidden="true">*</span>
          <strong>Evidence first.</strong>
          <strong>Quality always.</strong>
          <strong>Students succeed.</strong>
        </div>
      </aside>

      <main id="main-content" className="main">
        <header className="ocean-banner" aria-label="IELTS THÙY MINH exam-style platform banner">
          <div className="ocean-brand-lockup">
            <span className="ocean-shield brand-logo-photo" aria-hidden="true" />
            <div>
              <p className="ocean-eyebrow">{uiText.brand.promise}</p>
              <h2>{uiText.brand.name}</h2>
            </div>
          </div>

          <div className="ocean-wave-art" aria-hidden="true">
            <span className="wave wave-one" />
            <span className="wave wave-two" />
            <span className="wave wave-three" />
            <span className="sun-orb" />
          </div>

          <div className="ocean-actions" aria-label="System mode">
            <span className="notification-pill" aria-label="3 notifications">3</span>
            <span className="audit-pill">{uiText.navigation.auditMode}</span>
          </div>
        </header>

        <div className="topbar">
          <Link className="home-button" href="/ielts-general-online">
            {uiText.navigation.home}
          </Link>
          <label className="search-wrap">
            <span className="sr-only">{uiText.navigation.globalSearch}</span>
            <input className="search" placeholder={uiText.navigation.globalSearchPlaceholder} />
          </label>
          <div className="badge-list" aria-label="Platform status">
            <span className="badge sapphire">{uiText.navigation.estimatedBand}</span>
            <span className="badge amber">{uiText.navigation.studentTeacherMode}</span>
          </div>
        </div>

        {children}

        <footer className="footer-commitment">
          <span>Our commitment:</span> {uiText.brand.footerCommitment}
        </footer>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile student navigation">
        {mobileStudentLinks.map((item) => (
          <Link className="mobile-bottom-link" href={item.href} key={item.href}>
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
