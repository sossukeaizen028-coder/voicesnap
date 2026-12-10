import React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as SelectPrimitive from '@radix-ui/react-select';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronDown, X } from 'lucide-react';

/* 1. Pro Studio Slider (@radix-ui/react-slider) */
interface StudioSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onValueChange: (val: number) => void;
  ariaLabel?: string;
  className?: string;
}

export const StudioSlider: React.FC<StudioSliderProps> = ({
  value,
  min,
  max,
  step = 1,
  onValueChange,
  ariaLabel,
  className = '',
}) => (
  <SliderPrimitive.Root
    value={[Math.min(max, Math.max(min, value))]}
    min={min}
    max={max}
    step={step}
    aria-label={ariaLabel}
    onValueChange={([v]) => {
      if (typeof v === 'number') onValueChange(v);
    }}
    className={`relative flex items-center select-none touch-none w-full h-5 cursor-pointer group ${className}`}
  >
    <SliderPrimitive.Track className="bg-[#252A34] relative grow rounded-full h-1.5 overflow-hidden">
      <SliderPrimitive.Range className="absolute bg-[#7FE3F0] rounded-full h-full" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block w-3.5 h-3.5 rounded-full bg-[#7FE3F0] border-2 border-[#0A0B0D] shadow-[0_0_10px_rgba(127,227,240,0.45)] transition-transform group-hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B451] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B0D]" />
  </SliderPrimitive.Root>
);

/* 2. Pro Studio Switch (@radix-ui/react-switch) */
interface StudioSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  ariaLabel?: string;
  id?: string;
}

export const StudioSwitch: React.FC<StudioSwitchProps> = ({
  checked,
  onCheckedChange,
  ariaLabel,
  id,
}) => (
  <SwitchPrimitive.Root
    id={id}
    checked={checked}
    onCheckedChange={onCheckedChange}
    aria-label={ariaLabel}
    className="w-10 h-5 rounded-full relative transition-colors border border-[#252A34] bg-[#0A0B0D] data-[state=checked]:bg-[#7FE3F0]/25 data-[state=checked]:border-[#7FE3F0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B451] cursor-pointer shrink-0"
  >
    <SwitchPrimitive.Thumb className="block w-3.5 h-3.5 rounded-full bg-[#7C93A6] data-[state=checked]:bg-[#7FE3F0] transition-transform duration-150 translate-x-0.5 data-[state=checked]:translate-x-[21px]" />
  </SwitchPrimitive.Root>
);

/* 3. Pro Studio Select (@radix-ui/react-select) */
export interface StudioSelectOption {
  value: string;
  label: string;
}

interface StudioSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: StudioSelectOption[];
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
}

export const StudioSelect: React.FC<StudioSelectProps> = ({
  value,
  onValueChange,
  options,
  ariaLabel,
  placeholder = 'Select...',
  className = '',
}) => (
  <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
    <SelectPrimitive.Trigger
      aria-label={ariaLabel}
      className={`min-h-[34px] inline-flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#14171D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#7FE3F0]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B451] cursor-pointer whitespace-nowrap ${className}`}
    >
      <SelectPrimitive.Value placeholder={placeholder} />
      <SelectPrimitive.Icon>
        <ChevronDown className="w-3.5 h-3.5 text-[#7C93A6] shrink-0" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position="popper"
        sideOffset={4}
        className="z-50 min-w-[160px] max-h-64 overflow-hidden rounded-lg bg-[#14171D] border border-[#252A34] shadow-2xl p-1 text-xs text-[#EDF4F6]"
      >
        <SelectPrimitive.Viewport className="p-0.5 space-y-0.5">
          {options.map((opt) => (
            <SelectPrimitive.Item
              key={opt.value}
              value={opt.value}
              className="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#EDF4F6] select-none cursor-pointer outline-none data-[highlighted]:bg-[#252A34] data-[highlighted]:text-[#F5B451] data-[state=checked]:text-[#7FE3F0]"
            >
              <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
              <SelectPrimitive.ItemIndicator>
                <Check className="w-3 h-3 text-[#7FE3F0]" />
              </SelectPrimitive.ItemIndicator>
            </SelectPrimitive.Item>
          ))}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  </SelectPrimitive.Root>
);

/* 4. Pro Studio Dialog (@radix-ui/react-dialog) */
interface StudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const StudioDialog: React.FC<StudioDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = 'max-w-md',
}) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm" />
      <DialogPrimitive.Content
        className={`fixed left-1/2 top-1/2 z-50 w-[94vw] ${maxWidthClass} -translate-x-1/2 -translate-y-1/2 rounded-xl bg-[#14171D] border border-[#252A34] p-5 shadow-2xl focus:outline-none space-y-4`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogPrimitive.Title className="font-display text-base font-semibold text-[#EDF4F6]">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="text-xs text-[#7C93A6] mt-1">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Close dialog"
            className="p-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);
