'use client';

import { useMemo } from 'react';
import { X } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { cn } from '@/lib/utils';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import {
  useEquipmentCountries,
  useEquipmentBusinessTypes,
  useEquipmentCustomers,
  useEquipmentCustomerLines,
} from '../../hooks/use-equipment-cascade';
import { MEETING_TYPES } from '../../constants/meeting-options';
import { PERIODS } from '../../lib/filters';

const ALL = '__all__';

interface Props {
  vertical?: boolean;
}

export function VocFilterBar({ vertical = false }: Props) {
  const {
    countryCode,
    businessTypeCode,
    customerCode,
    customerLineCode,
    meetingTypes,
    period,
    setCountryCode,
    setBusinessTypeCode,
    setCustomerCode,
    setCustomerLineCode,
    setMeetingTypes,
    setPeriod,
    clearAll,
  } = useVocFilterStore();

  const hasAny =
    !!countryCode ||
    !!businessTypeCode ||
    !!customerCode ||
    !!customerLineCode ||
    meetingTypes.length > 0 ||
    period !== 'all';

  const { data: countries = [] } = useEquipmentCountries();
  const { data: btList = [] }    = useEquipmentBusinessTypes(countryCode);
  const { data: customers = [] } = useEquipmentCustomers(countryCode, businessTypeCode);
  const { data: lines = [] }     = useEquipmentCustomerLines(countryCode, businessTypeCode, customerCode);

  const mTypeOptions = useMemo(
    () => MEETING_TYPES.map((t) => ({ value: t, label: t })),
    [],
  );

  if (vertical) {
    return (
      <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low/40 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">필터</span>
          {hasAny && (
            <button
              onClick={clearAll}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3 w-3" />
              초기화
            </button>
          )}
        </div>

        {/* 기간 */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">기간</span>
          <div className="flex flex-wrap gap-1">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                  period === p.key
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-outline-variant/40 text-muted-foreground hover:text-foreground hover:border-foreground/30',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 국가 */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">국가</span>
          <Select value={countryCode ?? ALL} onValueChange={(v) => setCountryCode(v === ALL ? null : v)}>
            <SelectTrigger className="h-8 text-xs w-full">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {countries.map((c) => (
                <SelectItem key={c.code} value={c.code}>{c.name_ko ?? c.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Business Type */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Business Type</span>
          <Select
            value={businessTypeCode ?? ALL}
            onValueChange={(v) => setBusinessTypeCode(v === ALL ? null : v)}
            disabled={!countryCode || btList.length === 0}
          >
            <SelectTrigger className="h-8 text-xs w-full">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {btList.map((b) => (
                <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 고객사 */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">고객사</span>
          <Select
            value={customerCode ?? ALL}
            onValueChange={(v) => setCustomerCode(v === ALL ? null : v)}
            disabled={!businessTypeCode || customers.length === 0}
          >
            <SelectTrigger className="h-8 text-xs w-full">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {customers.map((c) => (
                <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Customer Line */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Customer Line</span>
          <Select
            value={customerLineCode ?? ALL}
            onValueChange={(v) => setCustomerLineCode(v === ALL ? null : v)}
            disabled={!customerCode || lines.length === 0}
          >
            <SelectTrigger className="h-8 text-xs w-full">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {lines.map((l) => (
                <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 미팅 종류 */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">미팅 종류</span>
          <MultiSelect
            options={mTypeOptions}
            value={meetingTypes}
            onChange={setMeetingTypes}
            placeholder="전체"
            searchPlaceholder="종류 검색..."
          />
        </div>
      </div>
    );
  }

  // 수평 모드 (기존 레이아웃)
  return (
    <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low/40 px-4 py-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">필터</span>
        {hasAny && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
            초기화
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* 국가 */}
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-medium text-muted-foreground">국가</span>
          <Select value={countryCode ?? ALL} onValueChange={(v) => setCountryCode(v === ALL ? null : v)}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {countries.map((c) => (
                <SelectItem key={c.code} value={c.code}>{c.name_ko ?? c.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Business Type */}
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-medium text-muted-foreground">Business Type</span>
          <Select
            value={businessTypeCode ?? ALL}
            onValueChange={(v) => setBusinessTypeCode(v === ALL ? null : v)}
            disabled={!countryCode || btList.length === 0}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {btList.map((b) => (
                <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 고객사 */}
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-medium text-muted-foreground">고객사</span>
          <Select
            value={customerCode ?? ALL}
            onValueChange={(v) => setCustomerCode(v === ALL ? null : v)}
            disabled={!businessTypeCode || customers.length === 0}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {customers.map((c) => (
                <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Customer Line */}
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-medium text-muted-foreground">Customer Line</span>
          <Select
            value={customerLineCode ?? ALL}
            onValueChange={(v) => setCustomerLineCode(v === ALL ? null : v)}
            disabled={!customerCode || lines.length === 0}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="전체" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>전체</SelectItem>
              {lines.map((l) => (
                <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 미팅 종류 */}
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-xs font-medium text-muted-foreground">미팅 종류</span>
          <MultiSelect
            options={mTypeOptions}
            value={meetingTypes}
            onChange={setMeetingTypes}
            placeholder="전체"
            searchPlaceholder="종류 검색..."
          />
        </div>
      </div>
    </div>
  );
}
