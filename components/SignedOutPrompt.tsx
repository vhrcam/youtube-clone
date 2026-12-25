import { Icon, type IconName } from "@/components/icons";
import SignInLink from "@/components/shell/SignInLink";

export default function SignedOutPrompt({ icon, title, text, next }: { icon: IconName; title: string; text: string; next: string }) {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name={icon} size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl leading-[34px] font-semibold">{title}</h1>
      <p className="mt-3 text-sm text-text">{text}</p>
      <div className="mt-6">
        <SignInLink next={next} />
      </div>
    </div>
  );
}
