import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { inline, Title } from "@/components/google/cards";
import { BirthdayForm, ContactForm, GenderForm, NameForm, PasswordForm } from "@/components/google/Forms";
import PageSuspense from "@/components/PageSuspense";
import { accountInfo, accountOwner } from "@/lib/google";

type Info = Awaited<ReturnType<typeof accountInfo>>;
type Setting = { title: string; back: string; text: string; help: number; sensitive?: boolean; form: (info: Info) => ReactNode };

const SETTINGS = new Map<string, Setting>([
  ["name", { title: "Name", back: "personal-info", text: "Changes to your name will be reflected across your Google Account.", help: 27442, form: (i) => <NameForm first={i.first} last={i.last} /> }],
  ["birthday", { title: "Birthday", back: "personal-info", text: "Your birthday may be used for account security and personalization across Google services.", help: 1733224, form: (i) => <BirthdayForm value={i.birthday} /> }],
  ["gender", { title: "Gender", back: "personal-info", text: "Your gender may be used for personalization across Google services.", help: 1733224, form: (i) => <GenderForm value={i.gender} /> }],
  ["password", { title: "Password", back: "security", text: "Choose a strong password and don’t reuse it for other accounts. Changing it signs you out everywhere except this device.", help: 41078, sensitive: true, form: () => <PasswordForm /> }],
  [
    "phone",
    { title: "Recovery phone", back: "security", text: "Your recovery phone is used to reach you in case we detect unusual activity in your account or you accidentally get locked out.", help: 183723, sensitive: true, form: (i) => <ContactForm field="phone" value={i.phone} /> },
  ],
  [
    "recovery-email",
    { title: "Recovery email", back: "security", text: "The address where Google can contact you if there’s unusual activity in your account or if you get locked out.", help: 183723, sensitive: true, form: (i) => <ContactForm field="recovery-email" value={i.recoveryEmail} /> },
  ],
]);

export async function generateMetadata({ params }: PageProps<"/myaccount/[setting]">): Promise<Metadata> {
  return { title: SETTINGS.get((await params).setting)?.title };
}

async function Edit({ params }: PageProps<"/myaccount/[setting]">) {
  const { setting: key } = await params;
  const setting = SETTINGS.get(key);
  if (!setting) notFound();
  const me = await accountOwner(`/myaccount/${key}`, setting.sensitive);
  const info = await accountInfo(me.id);
  return (
    <>
      <Title
        back={`/myaccount/${setting.back}`}
        text={
          <>
            {setting.text}{" "}
            <a href={`https://support.google.com/accounts/answer/${setting.help}`} target="_blank" rel="noreferrer" className={inline}>
              Learn more
            </a>
          </>
        }
      >
        {setting.title}
      </Title>
      {setting.form(info)}
    </>
  );
}

export default function EditSetting(props: PageProps<"/myaccount/[setting]">) {
  return (
    <PageSuspense>
      <Edit {...props} />
    </PageSuspense>
  );
}
