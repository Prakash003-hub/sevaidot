import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderPlus,
  Link2,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { catalogService, chatbotFlowService } from '../../services/apiServices';
import { useToast } from '../../context/ToastContext';
import { RichJobDetails } from '../../components/jobs/RichJobDetails';
import { FormFieldBuilder, RequiredDocsBuilder } from '../../components/forms/FormFieldBuilder';
import { PublicImageUploader } from '../../components/ui/FileUploader';
import { RichContentEditor } from '../../components/ui/RichContentEditor';
import {
  Badge,
  Button,
  Card,
  FieldLabel,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import {
  COMMON_DOCUMENT_PRESETS,
  STANDARD_FORM_FIELD_CATALOG,
  type ChatbotFlowAction,
  type ChatbotFlowActionType,
  type ChatbotFlowNode,
  type ServiceCategory,
  type ServiceItem,
} from '../../types';
import { formatINR, getApiErrorMessage } from '../../lib/utils';

function makeClientId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function updateNodeInTree(
  tree: ChatbotFlowNode[],
  targetId: string,
  updater: (n: ChatbotFlowNode) => ChatbotFlowNode
): ChatbotFlowNode[] {
  return tree.map((node) => {
    if (node.id === targetId) return updater(node);
    if (node.children?.length) {
      return { ...node, children: updateNodeInTree(node.children, targetId, updater) };
    }
    return node;
  });
}

function addNodeToTree(
  tree: ChatbotFlowNode[],
  parentId: string | null,
  newNode: ChatbotFlowNode
): ChatbotFlowNode[] {
  if (!parentId) return [...tree, { ...newNode, parentId: null, sortOrder: tree.length + 1 }];
  return tree.map((node) => {
    if (node.id === parentId) {
      const kids = node.children || [];
      return {
        ...node,
        children: [...kids, { ...newNode, parentId, sortOrder: kids.length + 1 }],
      };
    }
    if (node.children?.length) {
      return { ...node, children: addNodeToTree(node.children, parentId, newNode) };
    }
    return node;
  });
}

function removeNodeFromTree(tree: ChatbotFlowNode[], targetId: string): ChatbotFlowNode[] {
  return tree
    .filter((node) => node.id !== targetId)
    .map((node) =>
      node.children?.length
        ? { ...node, children: removeNodeFromTree(node.children, targetId) }
        : node
    );
}

function reorderNodeInTree(
  tree: ChatbotFlowNode[],
  targetId: string,
  direction: 'up' | 'down'
): ChatbotFlowNode[] {
  const idx = tree.findIndex((n) => n.id === targetId);
  if (idx !== -1) {
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= tree.length) return tree;
    const copy = [...tree];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    return copy.map((n, i) => ({ ...n, sortOrder: i + 1 }));
  }
  return tree.map((node) =>
    node.children?.length
      ? { ...node, children: reorderNodeInTree(node.children, targetId, direction) }
      : node
  );
}

function duplicateNodeSubtree(node: ChatbotFlowNode, parentId: string | null): ChatbotFlowNode {
  const newId = makeClientId('flow');
  return {
    ...node,
    id: newId,
    parentId,
    title: `${node.title} (Copy)`,
    response: node.response
      ? {
          ...node.response,
          actions: (node.response.actions || []).map((a) => ({ ...a, id: makeClientId('act') })),
        }
      : undefined,
    children: (node.children || []).map((child) => duplicateNodeSubtree(child, newId)),
    updatedAt: new Date().toISOString(),
  };
}

function countTreeStats(nodes: ChatbotFlowNode[]) {
  let total = 0;
  let linked = 0;
  let responses = 0;
  const walk = (list: ChatbotFlowNode[]) => {
    for (const n of list) {
      total += 1;
      if (n.linkedServiceId) linked += 1;
      if (n.response) responses += 1;
      if (n.children?.length) walk(n.children);
    }
  };
  walk(nodes);
  return { roots: nodes.length, total, linked, responses };
}

interface EditorDraft {
  node: ChatbotFlowNode;
  parentId: string | null;
  hasResponse: boolean;
  responseTitle: string;
  responseDescription: string;
  responseActions: ChatbotFlowAction[];
  isNew: boolean;
}

const EMPTY_SERVICE_DRAFT: Partial<ServiceItem> = {
  title: '',
  titleTa: '',
  categoryId: '',
  description: '',
  imageUrl: '',
  fee: 100,
  processingTime: '5 – 7 Working Days',
  eligibility: [],
  instructions: [],
  standardFields: ['fullName', 'dob', 'gender', 'phone', 'aadhaarNumber', 'address'],
  customFields: [],
  requiredDocs: [],
  chatbotOptions: [],
  chatbotKeywords: [],
  comingSoon: false,
  featured: false,
  enabled: true,
  status: 'published',
};

export function AdminChatbotFlowsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [flows, setFlows] = useState<ChatbotFlowNode[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Modals
  const [editor, setEditor] = useState<EditorDraft | null>(null);
  const [deletingNode, setDeletingNode] = useState<ChatbotFlowNode | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Integrated Application Form Drawer/Modal (joins Chatbot Flow ↔ Form Template!)
  const [formTargetNodeId, setFormTargetNodeId] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [serviceDraft, setServiceDraft] = useState<Partial<ServiceItem>>(EMPTY_SERVICE_DRAFT);
  const [savingService, setSavingService] = useState(false);
  const [keywordsText, setKeywordsText] = useState('');

  const loadAll = async () => {
    try {
      setLoading(true);
      const [flowRes, srvList, catList] = await Promise.all([
        chatbotFlowService.getFlows(true),
        catalogService.getServices({ all: true }),
        catalogService.getCategories(true),
      ]);
      const items = flowRes.items || [];
      setFlows(items);
      setServices(srvList);
      setCategories(catList);
      setExpandedIds(new Set(items.map((n) => n.id)));
      setHasUnsaved(false);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const serviceMap = useMemo(() => {
    const map = new Map<string, ServiceItem>();
    for (const s of services) map.set(s.id, s);
    return map;
  }, [services]);

  const stats = useMemo(() => countTreeStats(flows), [flows]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    const all = new Set<string>();
    const collect = (nodes: ChatbotFlowNode[]) => {
      nodes.forEach((n) => {
        all.add(n.id);
        if (n.children?.length) collect(n.children);
      });
    };
    collect(flows);
    setExpandedIds(all);
  };

  const collapseAll = () => setExpandedIds(new Set());

  const mutateFlows = (next: ChatbotFlowNode[]) => {
    setFlows(next);
    setHasUnsaved(true);
  };

  const handlePublish = async (treeToSave: ChatbotFlowNode[] = flows) => {
    try {
      setSaving(true);
      const res = await chatbotFlowService.saveFlows(treeToSave);
      setFlows(res.items);
      setHasUnsaved(false);
      showToast('Chatbot flows saved & published for all users.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncCatalog = async (mode: 'merge' | 'reset') => {
    if (
      mode === 'reset' &&
      !window.confirm(
        'Rebuild the entire flow tree from your Service Categories & Application Templates? Custom nested edits will be replaced.'
      )
    ) {
      return;
    }
    try {
      setSyncing(true);
      const res = await chatbotFlowService.syncFromCatalog(mode);
      setFlows(res.items);
      setExpandedIds(new Set(res.items.map((n) => n.id)));
      setHasUnsaved(false);
      showToast(
        mode === 'reset'
          ? `Rebuilt flow tree (${res.addedCount} linked service(s)).`
          : `Merged ${res.addedCount} missing application form(s) into flow tree.`,
        'success'
      );
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(flows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subi-chatbot-flows-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported chatbot flows JSON.', 'success');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '[]'));
        if (!Array.isArray(parsed)) throw new Error('JSON root must be an array of flow nodes.');
        mutateFlows(parsed);
        setExpandedIds(new Set(parsed.map((n: ChatbotFlowNode) => n.id)));
        showToast('Imported flow JSON. Click Save & Publish to go live.', 'info');
      } catch (err) {
        showToast(`Import failed: ${err instanceof Error ? err.message : 'Invalid JSON'}`, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // --- Node Editor Helpers ---
  const openCreateNode = (parentId: string | null) => {
    const newNode: ChatbotFlowNode = {
      id: makeClientId('flow'),
      parentId,
      title: '',
      titleTa: '',
      buttonText: '',
      description: '',
      status: 'published',
      sortOrder: 0,
      linkedServiceId: '',
      children: [],
    };
    setEditor({
      node: newNode,
      parentId,
      hasResponse: false,
      responseTitle: '',
      responseDescription: '',
      responseActions: [],
      isNew: true,
    });
  };

  const openEditNode = (node: ChatbotFlowNode) => {
    setEditor({
      node: { ...node },
      parentId: node.parentId,
      hasResponse: Boolean(node.response),
      responseTitle: node.response?.title || node.title,
      responseDescription: node.response?.description || '',
      responseActions: node.response?.actions ? [...node.response.actions] : [],
      isNew: false,
    });
  };

  const handleSaveNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const title = editor.node.title.trim();
    const buttonText = (editor.node.buttonText || title).trim();
    if (!title) return showToast('Option title is required.', 'error');
    if (!buttonText) return showToast('Button text is required.', 'error');

    let response = undefined;
    if (editor.hasResponse) {
      if (!editor.responseTitle.trim()) {
        return showToast('Response title is required when Final Response is enabled.', 'error');
      }
      response = {
        title: editor.responseTitle.trim(),
        description: editor.responseDescription,
        actions: editor.responseActions.map((a) => ({
          ...a,
          buttonText: a.buttonText.trim() || 'Open',
        })),
      };
    }

    const updatedNode: ChatbotFlowNode = {
      ...editor.node,
      title,
      titleTa: editor.node.titleTa?.trim() || '',
      buttonText,
      description: editor.node.description?.trim() || '',
      linkedServiceId: editor.node.linkedServiceId || '',
      response,
      updatedAt: new Date().toISOString(),
    };

    const next = editor.isNew
      ? addNodeToTree(flows, editor.parentId, updatedNode)
      : updateNodeInTree(flows, updatedNode.id, () => updatedNode);

    mutateFlows(next);
    if (editor.parentId) {
      setExpandedIds((prev) => new Set(prev).add(editor.parentId!));
    }
    setEditor(null);
    showToast(editor.isNew ? 'Node added. Click Save & Publish to apply live.' : 'Node updated.', 'success');
  };

  const addAction = (type: ChatbotFlowActionType) => {
    if (!editor) return;
    const nextAction: ChatbotFlowAction = {
      id: makeClientId('act'),
      type,
      buttonText:
        type === 'open_form'
          ? 'Apply Online Form'
          : type === 'url'
          ? 'Open Link'
          : type === 'whatsapp_msg'
          ? 'Ask on WhatsApp'
          : 'Share on WhatsApp',
      url: type === 'url' ? '/services' : '',
      message: type === 'whatsapp_msg' ? `Hi, I need details about ${editor.node.title || 'this service'}.` : '',
      shareContent: type === 'whatsapp_share' ? `${editor.node.title || 'Service'} — Apply via Subi Online Service` : '',
      serviceId: type === 'open_form' ? editor.node.linkedServiceId || services[0]?.id || '' : '',
    };
    setEditor({
      ...editor,
      responseActions: [...editor.responseActions, nextAction],
    });
  };

  // --- Integrated Application Form Editor ---
  const openServiceFormForNode = (node: ChatbotFlowNode | null, existingServiceId?: string) => {
    const targetId = existingServiceId || node?.linkedServiceId || '';
    const existing = targetId ? serviceMap.get(targetId) : undefined;
    setFormTargetNodeId(node?.id || null);

    if (existing) {
      setEditingServiceId(existing.id);
      setServiceDraft({ ...existing });
      setKeywordsText((existing.chatbotKeywords || []).join(', '));
    } else {
      setEditingServiceId(null);
      setServiceDraft({
        ...EMPTY_SERVICE_DRAFT,
        categoryId: categories[0]?.id || '',
        title: node?.title || '',
        titleTa: node?.titleTa || '',
        description: node?.description || '',
      });
      setKeywordsText('');
    }
    setServiceFormOpen(true);
  };

  const handleSaveServiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceDraft.title?.trim() || !serviceDraft.categoryId) {
      return showToast('Form title and category are required.', 'error');
    }
    try {
      setSavingService(true);
      const payload: Partial<ServiceItem> = {
        ...serviceDraft,
        chatbotKeywords: keywordsText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      let saved: ServiceItem;
      if (editingServiceId) {
        saved = await catalogService.updateService(editingServiceId, payload);
        showToast(`Application form "${saved.title}" updated.`, 'success');
      } else {
        saved = await catalogService.createService(payload);
        showToast(`Application form "${saved.title}" created & linked!`, 'success');
      }

      // Refresh local services list
      const refreshed = await catalogService.getServices({ all: true });
      setServices(refreshed);

      // Link newly created / edited service to node if triggered from a node
      if (formTargetNodeId) {
        const nextFlows = updateNodeInTree(flows, formTargetNodeId, (n) => ({
          ...n,
          linkedServiceId: saved.id,
        }));
        mutateFlows(nextFlows);
        if (editor && editor.node.id === formTargetNodeId) {
          setEditor({
            ...editor,
            node: { ...editor.node, linkedServiceId: saved.id },
          });
        }
      }

      setServiceFormOpen(false);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingService(false);
    }
  };

  // --- Recursive Tree Row ---
  const renderNode = (node: ChatbotFlowNode, depth = 0) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = expandedIds.has(node.id);
    const isDisabled = node.status === 'disabled';
    const linkedSrv = node.linkedServiceId ? serviceMap.get(node.linkedServiceId) : undefined;

    return (
      <div key={node.id} className={depth > 0 ? 'ml-4 sm:ml-6 mt-2' : 'mt-2.5'}>
        <div
          className={`flex flex-wrap sm:flex-nowrap items-start sm:items-center gap-2 rounded-xl border px-3 py-2.5 transition-all ${
            isDisabled
              ? 'border-slate-200 bg-slate-50 opacity-65'
              : depth === 0
              ? 'border-emerald-300 bg-white shadow-xs'
              : 'border-slate-200 bg-slate-50/80 hover:border-blue-300'
          }`}
        >
          <button
            type="button"
            onClick={() => toggleExpand(node.id)}
            className={`mt-0.5 sm:mt-0 rounded p-1 text-slate-500 hover:bg-slate-200/70 ${
              hasChildren ? 'visible' : 'invisible'
            }`}
            aria-label={isExpanded ? 'Collapse children' : 'Expand children'}
          >
            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>

          <div
            className={`mt-0.5 sm:mt-0 shrink-0 ${
              depth === 0 ? 'text-[#128c55]' : node.response ? 'text-violet-600' : 'text-blue-600'
            }`}
          >
            {depth === 0 ? (
              <FolderPlus className="h-4.5 w-4.5" />
            ) : node.response ? (
              <FileText className="h-4 w-4" />
            ) : (
              <CornerDownRight className="h-4 w-4" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-extrabold text-slate-900">{node.title}</span>
              {node.titleTa && (
                <span className="text-xs font-semibold text-teal-700">{node.titleTa}</span>
              )}
              <span className="rounded-md bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                Btn: {node.buttonText}
              </span>
              {linkedSrv && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Link2 className="h-3 w-3" /> Form: {linkedSrv.title} ({formatINR(linkedSrv.fee)})
                </span>
              )}
              {node.response && (
                <span className="rounded-md bg-violet-50 border border-violet-200 px-1.5 py-0.5 text-[10px] font-bold text-violet-800">
                  ✓ Response ({node.response.actions?.length || 0})
                </span>
              )}
              {isDisabled && <Badge tone="rose">Disabled</Badge>}
            </div>
            {node.description && (
              <p className="text-[11px] text-slate-500 line-clamp-1">{node.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0">
            <button
              type="button"
              onClick={() => openCreateNode(node.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300"
              title="Add nested child option"
            >
              <Plus className="h-3 w-3" /> Child
            </button>
            <button
              type="button"
              onClick={() => openServiceFormForNode(node)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                linkedSrv
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
              title={linkedSrv ? 'Edit linked Application Form Template' : 'Create & link Application Form Template'}
            >
              <FileText className="h-3 w-3" /> {linkedSrv ? 'Form' : '+ Form'}
            </button>
            <button
              type="button"
              onClick={() => openEditNode(node)}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              title="Edit node & response"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const clone = duplicateNodeSubtree(node, node.parentId);
                mutateFlows(addNodeToTree(flows, node.parentId, clone));
                showToast(`Duplicated "${node.title}".`, 'info');
              }}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              title="Duplicate node subtree"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mutateFlows(reorderNodeInTree(flows, node.id, 'up'))}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              title="Move Up"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => mutateFlows(reorderNodeInTree(flows, node.id, 'down'))}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              title="Move Down"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                mutateFlows(
                  updateNodeInTree(flows, node.id, (n) => ({
                    ...n,
                    status: n.status === 'disabled' ? 'published' : 'disabled',
                  }))
                )
              }
              className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                isDisabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
              title={isDisabled ? 'Enable option' : 'Disable option'}
            >
              {isDisabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setDeletingNode(node)}
              className="rounded-lg bg-rose-50 border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-100"
              title="Delete node"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="ml-4 sm:ml-6 border-l-2 border-dashed border-slate-300 pl-2">
            {(node.children || []).map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (loading) return <LoadingState label="Loading chatbot flow hierarchy & forms..." />;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <Card className="p-4 sm:p-5 border-t-4 border-t-[#128c55]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Bot className="h-5 w-5 text-[#128c55]" />
              <h2 className="text-xl font-extrabold text-slate-900">
                Chatbot Flow &amp; Application Form Manager
              </h2>
              {hasUnsaved ? (
                <Badge tone="amber">● Unsaved Draft Changes</Badge>
              ) : (
                <Badge tone="emerald">✓ Live &amp; Synced</Badge>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Visually create, nest, reorder, edit, link Application Forms, and test dynamic chatbot request → response flows for all users.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => openCreateNode(null)}>
              <Plus className="h-3.5 w-3.5" /> Create Request
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="h-3.5 w-3.5" /> Preview Flow
            </Button>
            <Button
              size="sm"
              loading={saving}
              onClick={() => handlePublish()}
            >
              <Save className="h-3.5 w-3.5" /> Save &amp; Publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={syncing}
              onClick={() => handleSyncCatalog('merge')}
              title="Add any missing services from Templates into this flow tree"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Merge Forms
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleSyncCatalog('reset')}
              title="Rebuild flow tree from Service Categories & Application Forms"
            >
              Rebuild from Catalog
            </Button>
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" /> Import
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
          </div>
        </div>
      </Card>

      {/* Stats + Tree controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
          <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1">
            Roots: {stats.roots}
          </span>
          <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1">
            Total Nodes: {stats.total}
          </span>
          <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
            Linked Forms: {stats.linked}
          </span>
          <span className="rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-1 text-violet-800">
            Final Responses: {stats.responses}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={expandAll}>Expand All</Button>
          <Button size="sm" variant="outline" onClick={collapseAll}>Collapse All</Button>
        </div>
      </div>

      {/* Recursive Flow Tree */}
      <Card className="p-3 sm:p-5">
        {flows.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <FolderPlus className="h-10 w-10 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No Chatbot Flows Configured</p>
            <p className="text-xs text-slate-500">
              Create your first root request or rebuild automatically from your Service Application Templates.
            </p>
            <div className="flex justify-center gap-2">
              <Button onClick={() => openCreateNode(null)}>+ Create Request</Button>
              <Button variant="outline" onClick={() => handleSyncCatalog('reset')}>
                Rebuild from Catalog
              </Button>
            </div>
          </div>
        ) : (
          <div>{flows.map((node) => renderNode(node, 0))}</div>
        )}
      </Card>

      {/* --- NODE EDITOR MODAL --- */}
      {editor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setEditor(null)}
        >
          <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
          <Card
            className="relative w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 slim-scroll"
          >
            <button
              type="button"
              onClick={() => setEditor(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-extrabold text-slate-900 border-b border-slate-200 pb-2.5 mb-4">
              {editor.isNew
                ? editor.parentId
                  ? 'Add Nested Child Option'
                  : 'Create Root Request'
                : 'Edit Flow Node & Response'}
            </h3>

            <form onSubmit={handleSaveNode} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Option Title (English)" required />
                  <Input
                    required
                    value={editor.node.title}
                    onChange={(e) =>
                      setEditor({ ...editor, node: { ...editor.node, title: e.target.value } })
                    }
                    placeholder="e.g. Income Certificate"
                  />
                </div>
                <div>
                  <FieldLabel label="Option Title (Tamil — Optional)" />
                  <Input
                    value={editor.node.titleTa || ''}
                    onChange={(e) =>
                      setEditor({ ...editor, node: { ...editor.node, titleTa: e.target.value } })
                    }
                    placeholder="வருமானச் சான்றிதழ்"
                  />
                </div>
              </div>

              <div>
                <FieldLabel label="Chatbot Button Text" required />
                <Input
                  required
                  value={editor.node.buttonText}
                  onChange={(e) =>
                    setEditor({ ...editor, node: { ...editor.node, buttonText: e.target.value } })
                  }
                  placeholder="Label shown on the button users tap"
                />
              </div>

              <div>
                <FieldLabel label="Short Description (Optional)" />
                <Textarea
                  rows={2}
                  value={editor.node.description || ''}
                  onChange={(e) =>
                    setEditor({ ...editor, node: { ...editor.node, description: e.target.value } })
                  }
                />
              </div>

              {/* Joined Application Form Link */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-900 inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5" /> Linked Application Form Template
                  </span>
                  <button
                    type="button"
                    onClick={() => openServiceFormForNode(editor.node, editor.node.linkedServiceId)}
                    className="rounded-lg bg-[#128c55] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0f7a49]"
                  >
                    {editor.node.linkedServiceId ? 'Edit Linked Form' : '+ Create & Link New Form'}
                  </button>
                </div>
                <Select
                  value={editor.node.linkedServiceId || ''}
                  onChange={(e) =>
                    setEditor({
                      ...editor,
                      node: { ...editor.node, linkedServiceId: e.target.value },
                    })
                  }
                >
                  <option value="">— No linked form (menu / info node only) —</option>
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({formatINR(srv.fee)})
                    </option>
                  ))}
                </Select>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editor.node.status !== 'disabled'}
                  onChange={(e) =>
                    setEditor({
                      ...editor,
                      node: { ...editor.node, status: e.target.checked ? 'published' : 'disabled' },
                    })
                  }
                  className="accent-teal-600 h-4 w-4"
                />
                Enable this option in the live Chatbot
              </label>

              {/* Final Response Config */}
              <div className="border-t border-dashed border-slate-300 pt-3 space-y-3">
                <label className="flex items-center gap-2 text-xs font-extrabold text-violet-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.hasResponse}
                    onChange={(e) => setEditor({ ...editor, hasResponse: e.target.checked })}
                    className="accent-violet-600 h-4 w-4"
                  />
                  Configure Final Response Card for this Node
                </label>

                {editor.hasResponse && (
                  <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-3">
                    <div>
                      <FieldLabel label="Response Headline / Title" required />
                      <Input
                        required
                        value={editor.responseTitle}
                        onChange={(e) => setEditor({ ...editor, responseTitle: e.target.value })}
                      />
                    </div>

                    <RichContentEditor
                      label="Response Content (Word-like Markdown Formatting)"
                      value={editor.responseDescription}
                      onChange={(val) => setEditor({ ...editor, responseDescription: val })}
                      preset="chatbot"
                      titleHint={editor.node.title}
                      rows={8}
                    />

                    {/* Action Buttons */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-violet-900">
                          Action Buttons ({editor.responseActions.length})
                        </span>
                        <div className="flex flex-wrap gap-1">
                          <button type="button" onClick={() => addAction('open_form')} className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">+ Open Form</button>
                          <button type="button" onClick={() => addAction('url')} className="rounded-md bg-white border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-700">+ URL</button>
                          <button type="button" onClick={() => addAction('whatsapp_msg')} className="rounded-md bg-white border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-700">+ WA Msg</button>
                          <button type="button" onClick={() => addAction('whatsapp_share')} className="rounded-md bg-white border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-700">+ WA Share</button>
                        </div>
                      </div>

                      {editor.responseActions.map((act, idx) => (
                        <div key={act.id} className="rounded-lg border border-violet-200 bg-white p-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-extrabold uppercase text-violet-700">
                              Action #{idx + 1} · {act.type}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.filter((a) => a.id !== act.id),
                                })
                              }
                              className="text-rose-600 hover:bg-rose-50 rounded p-0.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            <Input
                              placeholder="Button Text"
                              value={act.buttonText}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id ? { ...a, buttonText: e.target.value } : a
                                  ),
                                })
                              }
                            />
                            <Select
                              value={act.type}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id
                                      ? { ...a, type: e.target.value as ChatbotFlowActionType }
                                      : a
                                  ),
                                })
                              }
                            >
                              <option value="open_form">Open Application Form</option>
                              <option value="url">URL Link</option>
                              <option value="whatsapp_msg">WhatsApp Message</option>
                              <option value="whatsapp_share">WhatsApp Share</option>
                            </Select>
                          </div>
                          {act.type === 'open_form' && (
                            <Select
                              value={act.serviceId || ''}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id ? { ...a, serviceId: e.target.value } : a
                                  ),
                                })
                              }
                            >
                              <option value="">Use node's linked service form</option>
                              {services.map((s) => (
                                <option key={s.id} value={s.id}>{s.title} ({formatINR(s.fee)})</option>
                              ))}
                            </Select>
                          )}
                          {act.type === 'url' && (
                            <Input
                              placeholder="/services or https://..."
                              value={act.url || ''}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id ? { ...a, url: e.target.value } : a
                                  ),
                                })
                              }
                            />
                          )}
                          {act.type === 'whatsapp_msg' && (
                            <Input
                              placeholder="Prefilled WhatsApp message"
                              value={act.message || ''}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id ? { ...a, message: e.target.value } : a
                                  ),
                                })
                              }
                            />
                          )}
                          {act.type === 'whatsapp_share' && (
                            <Input
                              placeholder="Text to share on WhatsApp"
                              value={act.shareContent || ''}
                              onChange={(e) =>
                                setEditor({
                                  ...editor,
                                  responseActions: editor.responseActions.map((a) =>
                                    a.id === act.id ? { ...a, shareContent: e.target.value } : a
                                  ),
                                })
                              }
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <Button type="submit" className="flex-1">Save Node</Button>
                <Button type="button" variant="outline" onClick={() => setEditor(null)}>Cancel</Button>
              </div>
            </form>
          </Card>
          </div>
        </div>
      )}

      {/* --- INTEGRATED APPLICATION FORM BUILDER MODAL --- */}
      {serviceFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setServiceFormOpen(false)}
        >
          <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
          <Card
            className="relative w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 slim-scroll border-t-4 border-t-teal-600"
          >
            <button
              type="button"
              onClick={() => setServiceFormOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-extrabold text-slate-900 mb-1">
              {editingServiceId ? 'Edit Linked Application Form Template' : 'Create & Link New Application Form'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Changes save immediately to your Services catalog and reflect inside both `/services` and the live Chatbot.
            </p>

            <form onSubmit={handleSaveServiceForm} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Form Title (English)" required />
                  <Input
                    required
                    value={serviceDraft.title || ''}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, title: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel label="Form Title (Tamil)" />
                  <Input
                    value={serviceDraft.titleTa || ''}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, titleTa: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <FieldLabel label="Category" required />
                  <Select
                    required
                    value={serviceDraft.categoryId || ''}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, categoryId: e.target.value })}
                  >
                    <option value="">Select...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel label="Service Fee (INR)" required />
                  <Input
                    type="number"
                    min={0}
                    value={serviceDraft.fee ?? 0}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, fee: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <FieldLabel label="Processing Time" />
                  <Input
                    value={serviceDraft.processingTime || ''}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, processingTime: e.target.value })}
                  />
                </div>
              </div>

              <RichContentEditor
                label="Service Description / Details (Word-like Markdown Formatting)"
                value={serviceDraft.description || ''}
                onChange={(val) => setServiceDraft({ ...serviceDraft, description: val })}
                preset="service"
                titleHint={serviceDraft.title}
                rows={6}
              />

              <PublicImageUploader
                label="Service Card Image"
                value={serviceDraft.imageUrl}
                folder="services"
                aspectPreset="square"
                allowAspectSelect
                allowUrlInput
                onChange={(url) => setServiceDraft({ ...serviceDraft, imageUrl: url })}
              />

              <div>
                <FieldLabel label="Search Keywords (comma-separated)" />
                <Input
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="income, salary, வருமானம்"
                />
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-bold uppercase text-navy-900">Standard Application Fields</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                  {STANDARD_FORM_FIELD_CATALOG.map((f) => {
                    const checked = (serviceDraft.standardFields || []).includes(f.name);
                    return (
                      <label key={f.name} className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const curr = serviceDraft.standardFields || [];
                            setServiceDraft({
                              ...serviceDraft,
                              standardFields: checked
                                ? curr.filter((x) => x !== f.name)
                                : [...curr, f.name],
                            });
                          }}
                          className="accent-teal-600"
                        />
                        <span className="truncate">{f.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-bold uppercase text-navy-900">Required Documents</p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_DOCUMENT_PRESETS.map((p) => {
                    const active = (serviceDraft.requiredDocs || []).some((d) => d.id === p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          const curr = serviceDraft.requiredDocs || [];
                          setServiceDraft({
                            ...serviceDraft,
                            requiredDocs: active
                              ? curr.filter((d) => d.id !== p.id)
                              : [...curr, { ...p }],
                          });
                        }}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          active ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}{p.label}
                      </button>
                    );
                  })}
                </div>
                <RequiredDocsBuilder
                  docs={serviceDraft.requiredDocs || []}
                  onChange={(docs) => setServiceDraft({ ...serviceDraft, requiredDocs: docs })}
                />
              </div>

              <div className="border-t border-slate-200 pt-3">
                <FormFieldBuilder
                  customFields={serviceDraft.customFields || []}
                  onChange={(fields) => setServiceDraft({ ...serviceDraft, customFields: fields })}
                />
              </div>

              <div className="flex flex-wrap gap-4 border-t border-slate-200 pt-3 text-xs font-bold">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceDraft.enabled !== false}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, enabled: e.target.checked })}
                    className="accent-teal-600"
                  />
                  Enabled
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serviceDraft.status === 'published'}
                    onChange={(e) =>
                      setServiceDraft({
                        ...serviceDraft,
                        status: e.target.checked ? 'published' : 'draft',
                      })
                    }
                    className="accent-teal-600"
                  />
                  Published
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(serviceDraft.comingSoon)}
                    onChange={(e) =>
                      setServiceDraft({ ...serviceDraft, comingSoon: e.target.checked })
                    }
                    className="accent-amber-500"
                  />
                  Coming Soon
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <Button type="submit" loading={savingService} className="flex-1">
                  {editingServiceId ? 'Update Application Form' : 'Create & Link Form'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setServiceFormOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
          </div>
        </div>
      )}

      {/* --- DELETE CONFIRMATION --- */}
      {deletingNode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setDeletingNode(null)}
        >
          <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
          <Card className="w-full p-5 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h3 className="text-base font-extrabold text-slate-900">Delete Flow Node</h3>
            </div>
            <p className="text-sm text-slate-600">
              Delete <strong>"{deletingNode.title}"</strong>?
              {deletingNode.children && deletingNode.children.length > 0 && (
                <span className="mt-2 block rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                  Warning: {deletingNode.children.length} nested child option(s) inside this node will also be removed!
                </span>
              )}
            </p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => {
                  mutateFlows(removeNodeFromTree(flows, deletingNode.id));
                  setDeletingNode(null);
                  showToast('Node removed. Click Save & Publish to persist.', 'info');
                }}
              >
                Yes, Delete
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => setDeletingNode(null)}>
                Cancel
              </Button>
            </div>
          </Card>
          </div>
        </div>
      )}

      {/* --- INTERACTIVE LIVE PREVIEW MODAL --- */}
      {previewOpen && (
        <FlowPreviewModal
          flows={flows}
          serviceMap={serviceMap}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

function FlowPreviewModal({
  flows,
  serviceMap,
  onClose,
}: {
  flows: ChatbotFlowNode[];
  serviceMap: Map<string, ServiceItem>;
  onClose: () => void;
}) {
  const [navStack, setNavStack] = useState<string[]>([]);

  const state = useMemo(() => {
    if (navStack.length === 0) {
      return { kind: 'menu' as const, nodes: flows.filter((n) => n.status !== 'disabled'), active: null as ChatbotFlowNode | null };
    }
    let currentList = flows;
    let found: ChatbotFlowNode | null = null;
    for (const id of navStack) {
      found = currentList.find((n) => n.id === id) || null;
      if (!found) break;
      currentList = found.children || [];
    }
    if (!found) return { kind: 'menu' as const, nodes: [], active: null };
    const enabledChildren = (found.children || []).filter((c) => c.status !== 'disabled');
    if (found.response && enabledChildren.length === 0) {
      return { kind: 'response' as const, nodes: [], active: found };
    }
    return { kind: 'menu' as const, nodes: enabledChildren, active: found };
  }, [flows, navStack]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl bg-slate-50 shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#075e54] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="text-sm font-extrabold">Admin Live Chatbot Preview</span>
          </div>
          <button type="button" onClick={onClose} className="text-emerald-100 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-3 slim-scroll">
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-xs">
            <p className="font-bold text-slate-900 mb-0.5">
              {state.active ? state.active.title : '👋 Welcome! Choose an option to test:'}
            </p>
            {state.active?.description && <p>{state.active.description}</p>}
          </div>

          {state.kind === 'response' && state.active?.response ? (
            <div className="rounded-2xl border-2 border-violet-300 bg-white p-4 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700">
                Final Response Preview
              </span>
              <h4 className="text-base font-extrabold text-slate-900">
                {state.active.response.title}
              </h4>
              <RichJobDetails content={state.active.response.description} />
              <div className="space-y-2 pt-1">
                {(state.active.response.actions || []).map((act) => {
                  const srvId = act.serviceId || state.active?.linkedServiceId;
                  const srv = srvId ? serviceMap.get(srvId) : undefined;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        if (act.type === 'open_form') {
                          window.alert(`Simulating Form Open: "${srv?.title || srvId || 'Unknown'}"`);
                        } else if (act.type === 'url') {
                          window.alert(`Simulating URL: ${act.url}`);
                        } else if (act.type === 'whatsapp_msg') {
                          window.alert(`Simulating WhatsApp Msg: "${act.message}"`);
                        } else {
                          window.alert(`Simulating WhatsApp Share: "${act.shareContent}"`);
                        }
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white ${
                        act.type === 'open_form'
                          ? 'bg-[#128c55]'
                          : act.type === 'url'
                          ? 'bg-blue-600'
                          : 'bg-[#25d366]'
                      }`}
                    >
                      {act.type === 'open_form' ? (
                        <FileText className="h-3.5 w-3.5" />
                      ) : act.type === 'url' ? (
                        <ExternalLink className="h-3.5 w-3.5" />
                      ) : act.type === 'whatsapp_msg' ? (
                        <MessageSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Share2 className="h-3.5 w-3.5" />
                      )}
                      {act.buttonText}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {state.active?.linkedServiceId && serviceMap.has(state.active.linkedServiceId) && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 flex items-center justify-between">
                  <span>Linked Form: {serviceMap.get(state.active.linkedServiceId)!.title}</span>
                  <span>{formatINR(serviceMap.get(state.active.linkedServiceId)!.fee)}</span>
                </div>
              )}
              {state.nodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setNavStack((prev) => [...prev, n.id])}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-[#128c55] hover:bg-emerald-50/40"
                >
                  <span>
                    {n.buttonText}
                    {n.response && <span className="ml-1.5 text-[10px] text-violet-600">• Info</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              ))}
              {state.nodes.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">
                  No active child options configured under this node.
                </p>
              )}
            </div>
          )}

          {navStack.length > 0 && (
            <div className="flex gap-2 border-t border-slate-200 pt-3">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => setNavStack((p) => p.slice(0, -1))}>
                ← Back
              </Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={() => setNavStack([])}>
                Main Menu
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
