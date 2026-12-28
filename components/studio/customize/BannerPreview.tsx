const fill = "bg-cover bg-center";
const frame = "border-[#c6c6c6] dark:border-[#e5e5e5]";
const solid = "bg-[#c6c6c6] dark:bg-[#e5e5e5]";
const edge = "bg-[#a3a3a3] dark:bg-[#c7c7c7]";

export default function BannerPreview({ src }: { src: string | null }) {
  const style = src ? { backgroundImage: `url("${src}")` } : { backgroundColor: "#4d4d4d" };
  return (
    <div aria-hidden className="relative h-full w-[290px] [&_i]:absolute [&_i]:block">
      <i className={`${solid} top-[13px] left-[63px] h-[94px] w-[164px]`} />
      <i className="top-[17px] left-[67px] h-[82px] w-[156px] overflow-hidden bg-[#0f0f0f]">
        <i style={style} className={`${fill} -top-[3px] h-[88px] w-full opacity-40`} />
        <i style={style} className={`${fill} -top-[3px] h-[88px] w-full [clip-path:inset(31px_0)]`} />
      </i>
      <i className={`${frame} top-[69px] left-[79px] h-[52px] w-[92px] border-2 border-b-0 bg-[#212121]`}>
        <i style={style} className={`${fill} h-3.5 w-full`} />
      </i>
      <i className={`${edge} top-[119px] left-[79px] h-0.5 w-[92px]`} />
      <i className={`${solid} top-[121px] left-[67px] h-[18px] w-[116px] [clip-path:polygon(12px_0,104px_0,100%_100%,0_100%)]`} />
      <i className={`${edge} top-[139px] left-[67px] h-0.5 w-[116px]`} />
      <i className={`${solid} top-[141px] left-[67px] h-[3px] w-[116px]`} />
      <i className={`${frame} top-[79px] left-[179px] h-[49px] w-7 border-2 border-b-[6px] bg-[#212121]`}>
        <i style={style} className={`${fill} h-[5px] w-full`} />
      </i>
      <i className="top-[124px] left-[190px] h-0.5 w-1.5 bg-[#8a8a8a]" />
    </div>
  );
}
