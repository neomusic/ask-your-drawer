import type { IconFunction } from 'reicon/createIcon';
import Add from 'reicon/icons/Add';
import ArrowLeft from 'reicon/icons/ArrowLeft';
import Check from 'reicon/icons/Check';
import ChevronDown from 'reicon/icons/ChevronDown';
import ChevronUp from 'reicon/icons/ChevronUp';
import Refresh from 'reicon/icons/Refresh';
import ScanBarcode from 'reicon/icons/ScanBarcode';
import Search from 'reicon/icons/Search';
import Send from 'reicon/icons/Send';
import Trash from 'reicon/icons/Trash';
import X from 'reicon/icons/X';

interface IconProps {
  className?: string;
  size?: number;
}

/**
 * Icone da reicon (https://reicon.dev), SSR-safe: `toSvg()` produce markup
 * statico e fidato (non da input utente), iniettato in un wrapper con
 * `display: contents` per non aggiungere nodi al layout.
 */
function renderIcon(icon: IconFunction, { className, size = 20 }: IconProps) {
  return (
    <i
      aria-hidden="true"
      style={{ display: 'contents' }}
      dangerouslySetInnerHTML={{ __html: icon.toSvg({ size, strokeWidth: 1.75, className }) }}
    />
  );
}

export function SearchIcon(props: IconProps = {}) {
  return renderIcon(Search, props);
}

export function ScanIcon(props: IconProps = {}) {
  return renderIcon(ScanBarcode, props);
}

export function PlusIcon(props: IconProps = {}) {
  return renderIcon(Add, props);
}

export function ChevronDownIcon(props: IconProps = {}) {
  return renderIcon(ChevronDown, props);
}

export function ChevronUpIcon(props: IconProps = {}) {
  return renderIcon(ChevronUp, props);
}

export function TrashIcon(props: IconProps = {}) {
  return renderIcon(Trash, props);
}

export function ArrowLeftIcon(props: IconProps = {}) {
  return renderIcon(ArrowLeft, props);
}

export function SendIcon(props: IconProps = {}) {
  return renderIcon(Send, props);
}

export function RefreshIcon(props: IconProps = {}) {
  return renderIcon(Refresh, props);
}

export function CloseIcon(props: IconProps = {}) {
  return renderIcon(X, props);
}

export function CheckIcon(props: IconProps = {}) {
  return renderIcon(Check, props);
}
