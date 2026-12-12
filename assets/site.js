// SirajOS landing page behaviour: nav, platform tabs, scroll reveal, early-access form.
// Early-access requests are saved to the "sirajos-web" Supabase project.
// This publishable key is meant to be public: the database only lets it ADD rows
// to early_access_requests. It cannot read, change or delete anything.
const SUPABASE_URL = "https://yvcaivbmmmgicakchlow.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_TiNlfE6G_ZT0g2qsbQkTkw_ARAmQf2S";

document.getElementById("year").textContent = new Date().getFullYear();

// Nav
const nav = document.getElementById("nav");
const menuBtn = document.getElementById("menu-btn");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 8), { passive: true });
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
});
document.querySelectorAll("#mobile-menu a").forEach((a) => a.addEventListener("click", () => {
  nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false");
}));

// Tabs
const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const next = tabs[(i + d + tabs.length) % tabs.length];
    selectTab(next); next.focus();
  });
});

// Reveal on scroll
const els = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  els.forEach((el) => io.observe(el));
} else {
  els.forEach((el) => el.classList.add("in"));
}

// Early access form
const form = document.getElementById("early-form");
const msg = form.querySelector(".form-msg");
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.className = "form-msg";
  if (!form.checkValidity()) {
    const bad = form.querySelector(":invalid");
    msg.classList.add("err");
    msg.textContent = bad.type === "email" && bad.value ? "Please enter a valid email address." : "Please fill in the required fields.";
    bad.focus();
    return;
  }
  const data = Object.fromEntries(new FormData(form));
  // Spam trap: people never see the "website" field, bots fill it in.
  if (data.website) {
    msg.classList.add("ok");
    msg.textContent = "Thank you. We'll be in touch soon, in sha Allah.";
    form.reset();
    return;
  }
  const row = {
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    academy: data.academy.trim(),
    institution_type: data.type,
    student_count: data.size || null,
  };

  const btn = form.querySelector("button");
  btn.disabled = true;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/early_access_requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Prefer: "return=minimal", // the key can't read rows back, so don't ask for them
      },
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error(res.status);
    msg.classList.add("ok");
    msg.textContent = "Thank you. We'll be in touch soon, in sha Allah.";
    form.reset();
  } catch {
    msg.classList.add("err");
    msg.textContent = "Something went wrong. Please email hello@sirajos.com.";
  } finally {
    btn.disabled = false;
  }
});
