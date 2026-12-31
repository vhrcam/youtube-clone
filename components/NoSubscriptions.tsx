import { Icon } from "@/components/icons";

export default function NoSubscriptions() {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name="subscriptions" size={120} className="text-muted" />
      <h1 className="mt-6 text-2xl leading-8">Don&apos;t miss new videos</h1>
      <p className="mt-3 text-sm">Subscribe to your favorite channels to see their latest videos here</p>
    </div>
  );
}
