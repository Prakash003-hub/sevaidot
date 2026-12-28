import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import type { DynamicFieldType, FormFieldConfig, RequiredDocConfig } from '../../types';
import { Button, FieldLabel, Input, Select } from '../ui/Primitives';

const FIELD_TYPES: DynamicFieldType[] = [
  'text',
  'textarea',
  'number',
  'email',
  'phone',
  'date',
  'select',
  'radio',
  'checkbox',
];

export function FormFieldBuilder({
  customFields,
  onChange,
}: {
  customFields: FormFieldConfig[];
  onChange: (fields: FormFieldConfig[]) => void;
}) {
  const addField = () => {
    const id = `fld_${Date.now()}`;
    onChange([
      ...customFields,
      {
        id,
        name: `custom_${customFields.length + 1}`,
        label: 'New Field',
        type: 'text',
        required: false,
        placeholder: '',
      },
    ]);
  };

  const update = (idx: number, patch: Partial<FormFieldConfig>) => {
    onChange(customFields.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= customFields.length) return;
    const copy = [...customFields];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  const remove = (idx: number) => {
    onChange(customFields.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-900">
          Custom Dynamic Form Fields ({customFields.length})
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={addField}>
          <Plus className="h-3.5 w-3.5" /> Add Input Field
        </Button>
      </div>

      {customFields.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-500 text-center">
          No custom fields yet. Add fields like survey number, smart card number, annual income, etc.
        </p>
      ) : (
        <div className="space-y-3">
          {customFields.map((field, idx) => (
            <div key={field.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-800">Field #{idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => move(idx, -1)} className="rounded p-1 hover:bg-slate-200" aria-label="Move up">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} className="rounded p-1 hover:bg-slate-200" aria-label="Move down">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => remove(idx)} className="rounded p-1 text-rose-600 hover:bg-rose-50" aria-label="Delete field">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <FieldLabel label="Label" />
                  <Input
                    value={field.label}
                    onChange={(e) => update(idx, { label: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel label="Field Key" />
                  <Input
                    value={field.name}
                    onChange={(e) => update(idx, { name: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })}
                  />
                </div>
                <div>
                  <FieldLabel label="Type" />
                  <Select
                    value={field.type}
                    onChange={(e) => update(idx, { type: e.target.value as DynamicFieldType })}
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <FieldLabel label="Placeholder" />
                  <Input
                    value={field.placeholder || ''}
                    onChange={(e) => update(idx, { placeholder: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel label="Validation Regex" hint="Optional" />
                  <Input
                    value={field.pattern || ''}
                    placeholder="e.g. ^[0-9]{12}$"
                    onChange={(e) => update(idx, { pattern: e.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 text-xs font-semibold text-navy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) => update(idx, { required: e.target.checked })}
                    className="accent-teal-600"
                  />
                  Required field
                </label>
              </div>

              {(field.type === 'select' || field.type === 'radio') && (
                <div>
                  <FieldLabel label="Options (comma-separated)" />
                  <Input
                    value={(field.options || []).join(', ')}
                    onChange={(e) =>
                      update(idx, {
                        options: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Option 1, Option 2, Option 3"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RequiredDocsBuilder({
  docs,
  onChange,
}: {
  docs: RequiredDocConfig[];
  onChange: (docs: RequiredDocConfig[]) => void;
}) {
  const addCustom = () => {
    onChange([
      ...docs,
      {
        id: `doc_${Date.now()}`,
        label: 'Supporting Document',
        required: true,
        maxSizeMb: 5,
        acceptedTypes: 'image/*,.pdf',
      },
    ]);
  };

  const update = (idx: number, patch: Partial<RequiredDocConfig>) => {
    onChange(docs.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-900">
          Required Document Uploads ({docs.length})
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={addCustom}>
          <Plus className="h-3.5 w-3.5" /> Add Custom Upload
        </Button>
      </div>
      <div className="space-y-2">
        {docs.map((doc, idx) => (
          <div key={doc.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <Input
              className="sm:col-span-5"
              value={doc.label}
              onChange={(e) => update(idx, { label: e.target.value })}
              placeholder="Document name"
            />
            <Input
              className="sm:col-span-3"
              value={doc.labelTa || ''}
              onChange={(e) => update(idx, { labelTa: e.target.value })}
              placeholder="Tamil label (optional)"
            />
            <Input
              className="sm:col-span-2"
              type="number"
              min={1}
              max={10}
              value={doc.maxSizeMb}
              onChange={(e) => update(idx, { maxSizeMb: Number(e.target.value) || 5 })}
              title="Max size (MB)"
            />
            <div className="sm:col-span-2 flex items-center justify-between gap-1">
              <label className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.required}
                  onChange={(e) => update(idx, { required: e.target.checked })}
                  className="accent-teal-600"
                />
                Req
              </label>
              <button
                type="button"
                onClick={() => onChange(docs.filter((_, i) => i !== idx))}
                className="rounded p-1 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
