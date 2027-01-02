"use client";

import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  CircleUser, BarChart3, Clock3, Copy, Download, ExternalLink, EyeOff, FileText, History, Inbox, KeyRound, LayoutDashboard, Lock, MessageSquare,
  OctagonXIcon, Pencil, QrCode, Receipt, SearchIcon, Settings2, Share2, Shield, ShieldCheck, Split, Trash2, TriangleAlert, UserRound, Users, Wallet, type AppIcon, FileImage,
  Phone,
} from "@/components/icons";

export type LegalTopic = "privacy" | "terms" | null;

// The same address the website's privacy policy publishes. VITE_PRIVACY_CONTACT overrides it at build time.
const defaultContact = "tickets@evenfold-finance.p.tawk.email";
const contactAddress = () => (typeof window !== "undefined" && window.EVENFOLD_PRIVACY_CONTACT) || defaultContact;

function Contact({ title, text, subject }: { title: string; text: string; subject: string }) {
  const contact = contactAddress();
  return <div className="legal-contact">
    <span className="legal-icon"><Inbox size={20}/></span>
    <div><h3>{title}</h3><p>{text}</p><a href={`mailto:${contact}?subject=${encodeURIComponent(subject)}`}>{contact}</a></div>
  </div>;
}

function Section({ icon: Icon, title, children }: { icon: AppIcon; title: string; children: ReactNode }) {
  return <section className="legal-section">
    <h3><span className="legal-icon"><Icon size={18}/></span>{title}</h3>
    {children}
  </section>;
}

type Item = { icon: AppIcon; title: string; text: string; where?: string };
function Items({ items }: { items: Item[] }) {
  return <ul className="legal-items">{items.map(({ icon: Icon, title, text, where }) => <li key={title}>
    <Icon size={18}/>
    <div><strong>{title}</strong>{where && <span className="legal-where">{where}</span>}<p>{text}</p></div>
  </li>)}</ul>;
}

const highlights: { icon: AppIcon; title: string; text: string }[] = [
  { icon: OctagonXIcon, title: "No ads, no selling", text: "Your records are never sold or used for advertising." },
  { icon: Wallet, title: "No bank link", text: "EvenFold only has what you add yourself." },
  { icon: Receipt, title: "Receipts stay with you", text: "Receipt and QR images are not uploaded. Your profile photo and payment proofs are, if you add them." },
  { icon: EyeOff, title: "Sharing starts off", text: "Groups see your status only if you allow it." },
];

const collected: Item[] = [
  { icon: UserRound, title: "Your account", text: "Your name, email address and password. Sign-in is handled by Supabase. If you turn on Face ID or fingerprint sign-in, Supabase stores a public key for it. Your face or fingerprint stays on your device and is never sent to us." },
  { icon: CircleUser, title: "Profile photo, if you add one", text: "A small square copy is made on your device, without location details, then stored with your account. You can change or remove it in Account settings." },
  { icon: Phone, title: "GCash number, if you use Groups", text: "Asked for when you create or join a group, with your consent, and used so group members can pay each other. It is also filled in on payment reminders, which only you can send. You can change or remove it in Account settings." },
  { icon: Wallet, title: "Your finance records", text: "Expenses, budgets, goals (with the bank name and interest rate, if you add them), bills, loans, split bills, payment statuses, journal notes, and the names of borrowers or people you split with." },
  { icon: Users, title: "Groups, if you use them", text: "Your display name and groups, plus the shared expenses, payments and goals added to a group. If you used the earlier Friends feature, your friend code and connections are still stored." },
  { icon: Receipt, title: "Receipt photos", text: "Read on your device to fill in the form. The photo is not uploaded. Only the details you save are kept." },
  { icon: FileImage, title: "Payment proofs", text: "If you record an online group payment, the screenshot you add is uploaded and stored with that payment. A smaller copy is made on your device first." },
  { icon: QrCode, title: "Payment QR images", text: "Used in your browser to make a downloadable JPG. The app does not upload or save the image." },
  { icon: MessageSquare, title: "Feedback and messages", text: "What you send us. The feedback form is run by Jotform, and emails to our contact address go through Tawk.to." },
];

const rights: [AppIcon, string][] = [
  [SearchIcon, "Ask what personal data we hold and get access to it"],
  [Pencil, "Correct data that is wrong"],
  [Trash2, "Have your data deleted or blocked"],
  [Copy, "Get a copy of your data"],
  [OctagonXIcon, "Object to processing or withdraw consent"],
  [MessageSquare, "Raise a concern with us or the National Privacy Commission"],
];

const places: Item[] = [
  { icon: LayoutDashboard, title: "The app itself", where: "GitHub Pages", text: "Hosts the app's files, not your records." },
  { icon: Lock, title: "Account, finance and group records", where: "Supabase", text: "Cloud database and sign-in." },
  { icon: Inbox, title: "Account emails", where: "Gmail (Google)", text: "Sends messages such as sign-up confirmation to your email address." },
  { icon: KeyRound, title: "Sign-in session and preferences", where: "Your browser", text: "Keeps you signed in and remembers choices such as your theme." },
  { icon: Download, title: "Offline copy, if you turn it on", where: "This device (IndexedDB)", text: "Not encrypted. Removed when you sign out." },
  { icon: History, title: "App files for offline loading", where: "Browser cache", text: "Your Supabase records are not kept in this cache." },
  { icon: ShieldCheck, title: "Encrypted backups", where: "Wherever you save them", text: "Your passphrase is not uploaded." },
  { icon: FileText, title: "CSV, PDF and JPG downloads", where: "Wherever you save them", text: "Not encrypted, so keep them somewhere safe." },
];

function Privacy() {
  return <>
    <p className="legal-lead">EvenFold Finance is a personal finance tracker developed by Victor Tarra, who is responsible for the personal data it handles. This notice explains, in plain language, how the app treats your information under the Philippines’ Data Privacy Act of 2012 (Republic Act No. 10173). It describes our practices and is not a claim of certification.</p>
    <ul className="legal-highlights" aria-label="The short version">{highlights.map(({ icon: Icon, title, text }) => <li key={title}><span className="legal-icon"><Icon size={18}/></span><strong>{title}</strong><p>{text}</p></li>)}</ul>

    <Section icon={FileText} title="Information you give us">
      <Items items={collected}/>
      <p className="legal-note"><Users size={18}/><span>Adding other people’s names? Let them know when appropriate, and enter only what you need.</span></p>
    </Section>

    <Section icon={BarChart3} title="How we use it">
      <p>We use your data to show your tracker, calculate balances and reports, run Groups, send account emails, answer your messages, and keep your account secure.</p>
      <p>Each account is set up to open only its own finance records. The service providers named in this notice process information to run the service for us, and may do so on servers outside the Philippines.</p>
    </Section>

    <Section icon={Share2} title="What groups see">
      <p>People in your groups see your display name and your profile photo, if you added one. They see your budget status, days logged or goal progress only after you turn sharing on, and you can turn it off again.</p>
      <p>Everyone in a group can see the expenses, payments, goals and activity added to that group, including amounts and whether a payment was cash or online. Your personal records stay out of it.</p>
      <p>Someone in a group with you sees your GCash number when they record an online payment to you. It is not shown to anyone outside your groups, unless you include it in a payment reminder and send that yourself.</p>
      <p>A proof of payment screenshot can be opened only by the person who paid and the person paid. Cover any account details you do not want them to see before you add it.</p>
    </Section>

    <Section icon={Clock3} title="How long we keep it">
      <p>Your records stay until you delete them or delete your account. To delete your account, open <b>Settings</b>, choose <b>Account</b>, then type DELETE. Download a report or backup first if you want a copy. Your profile photo, GCash number and the payment screenshots you added are deleted with your account.</p>
      <p className="legal-note is-warning"><TriangleAlert size={18}/><span><b>What stays after you delete your account:</b> files you downloaded, offline copies on other devices, and shared entries in a group, which other members may still need for their balances.</span></p>
    </Section>

    <Section icon={ShieldCheck} title="Your rights">
      <p>Under RA 10173, you may:</p>
      <Points items={rights}/>
    </Section>

    <Section icon={Settings2} title="Where your data lives"><Items items={places}/></Section>

    <Section icon={Shield} title="Security and updates">
      <p>Use a strong password and keep your device locked. No online service can promise absolute security. If our practices change in an important way, we will update this notice and its date.</p>
    </Section>

    <Contact title="Privacy questions or requests" text="Email us and we will help. We may need to confirm it is you first." subject="EvenFold privacy request"/>
    <ul className="legal-links">
      <li><a href="https://privacy.gov.ph/data-subject-rights/" target="_blank" rel="noreferrer">National Privacy Commission: your rights<ExternalLink size={16}/></a></li>
      <li><a href="https://privacy.gov.ph/data-privacy-act/" target="_blank" rel="noreferrer">Read RA 10173<ExternalLink size={16}/></a></li>
    </ul>
  </>;
}

function Points({ items }: { items: [AppIcon, string][] }) {
  return <ul className="legal-points">{items.map(([Icon, text]) => <li key={text}><Icon size={18}/>{text}</li>)}</ul>;
}

function Terms({ onPrivacy }: { onPrivacy: () => void }) {
  return <>
    <p className="legal-lead">By using EvenFold Finance, you agree to these terms. Please read them along with our <button type="button" onClick={onPrivacy}>Privacy notice</button>.</p>

    <Section icon={UserRound} title="Your responsibilities">
      <p>By using the app, you agree to:</p>
      <Points items={[[FileText, "Use it only for lawful personal record keeping"], [Pencil, "Provide accurate account information"], [KeyRound, "Keep your account access secure"]]}/>
      <p>You are responsible for:</p>
      <Points items={[[Lock, "Who can access your account"], [Users, "The information you choose to enter about other people"]]}/>
    </Section>

    <Section icon={Wallet} title="Financial records">
      <p>The app calculates totals and equal group shares from the amounts you enter. Please check the figures before sending payment requests or making decisions based on them.</p>
      <Items items={[
        { icon: Receipt, title: "Paid bills", text: "A bill marked paid does not automatically add an expense." },
        { icon: Split, title: "Splits", text: "A split is tracked separately from your spending." },
      ]}/>
      <p className="legal-note is-warning"><TriangleAlert size={18}/><span><b>The app is a tracking tool only.</b> It is not a bank, a payment processor, or a financial adviser.</span></p>
    </Section>

    <Section icon={Download} title="Exports and availability">
      <p>PDF and JPG reports and split images are generated for your convenience. When sharing downloaded files or QR images, protect them as you would any personal document.</p>
      <p>Features may change or become unavailable. Keep your own backup of any records you need.</p>
    </Section>

    <Section icon={ShieldCheck} title="Acceptable use">
      <p>You agree not to:</p>
      <Points items={[[OctagonXIcon, "Attempt to access another user’s account"], [OctagonXIcon, "Interfere with or disrupt the service"]]}/>
    </Section>

    <Section icon={History} title="Changes to these terms">
      <p>These terms may be revised as the app evolves. If an updated version takes effect, continued use of the app means you accept that version.</p>
      <p>If you disagree with the updated terms, stop using the app and request deletion of your account and records.</p>
    </Section>

    <Section icon={Trash2} title="How to delete your account">
      <p>In the app, open <b>Settings</b>, choose <b>Account</b>, then type DELETE. You can also ask us by email.</p>
    </Section>
    <Contact title="Delete by email, or ask a question" text="We may need to confirm it is you first." subject="EvenFold account request"/>
  </>;
}

export function LegalDialog({ topic, onClose }: { topic: LegalTopic; onClose: () => void }) {
  const [fromTerms, setFromTerms] = useState(false); // the terms link to the privacy notice in the same dialog
  const privacy = topic === "privacy" || fromTerms;
  const title = privacy ? "Privacy notice" : "Terms and conditions";
  return <Dialog open={topic !== null} onOpenChange={open => { if (!open) { setFromTerms(false); onClose(); } }}>
    <DialogContent className="legal-dialog">
      <DialogHeader className="legal-head">
        <span className="legal-badge">{privacy ? <ShieldCheck size={24}/> : <FileText size={24}/>}</span>
        <div><DialogTitle>{title}</DialogTitle><DialogDescription>Updated December 31, 2026</DialogDescription></div>
      </DialogHeader>
      <div key={title} className="legal-copy" role="region" aria-label={title} tabIndex={0}>{privacy ? <Privacy/> : <Terms onPrivacy={() => setFromTerms(true)}/>}</div>
    </DialogContent>
  </Dialog>;
}
