import { Camera, ChartBar, House, UserCircle, UsersThree } from '@phosphor-icons/react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  onOpenSquatCam: () => void;
}

const LEFT_ITEMS: Array<{
  id: TabId;
  label: string;
  Icon: typeof House;
}> = [
  { id: 'trail', label: 'Trail', Icon: House },
  { id: 'crew', label: 'Crew', Icon: UsersThree },
];

const RIGHT_ITEMS: Array<{
  id: TabId;
  label: string;
  Icon: typeof House;
}> = [
  { id: 'progress', label: 'Progress', Icon: ChartBar },
  { id: 'you', label: 'You', Icon: UserCircle },
];

export function BottomNav({ activeTab, onSelect, onOpenSquatCam }: BottomNavProps) {
  const renderTab = ({ id, label, Icon }: (typeof LEFT_ITEMS)[number]) => {
    const isActive = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelect(id)}
        aria-current={isActive ? 'page' : undefined}
        className={`min-h-[48px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 ${
          isActive
            ? 'bg-[#B7FF00]/[0.12] text-[#B7FF00]'
            : 'text-[#A4AEA5] hover:text-[#F4F7F2]'
        }`}
      >
        <Icon size={21} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
        <span className="text-[11px] font-semibold leading-none">{label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="pace-glass-nav px-2 py-1.5 grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-end gap-1"
    >
      {LEFT_ITEMS.map(renderTab)}

      <div className="flex flex-col items-center justify-end px-1 pb-0.5">
        <button
          type="button"
          onClick={onOpenSquatCam}
          aria-label="Camera squat counter"
          title="Camera squat counter (on-device, no upload)"
          className="relative -mt-6 w-[50px] h-[50px] rounded-full bg-[#B7FF00] text-[#101800] border-[3px] border-[#070B08] shadow-[0_8px_22px_rgba(183,255,0,0.3)] flex items-center justify-center hover:brightness-105 active:scale-95 transition-[filter,transform] duration-150 shrink-0"
        >
          <Camera size={23} weight="bold" aria-hidden="true" />
        </button>
        <span className="text-[10px] font-bold text-[#B7FF00] leading-none mt-1 select-none">
          Squats
        </span>
      </div>

      {RIGHT_ITEMS.map(renderTab)}
    </nav>
  );
}
