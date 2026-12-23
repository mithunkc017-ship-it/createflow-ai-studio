export type Mode = 'Image' | 'Video'
export interface Attachment { name: string; size: number; mime: string; preview?: string }
export type Status = 'queued' | 'in_progress' | 'completed' | 'incomplete' | 'failed' | 'cancelled'
export type Phase = 'queued' | 'running' | 'waiting_for_input' | 'cancelling' | 'finished'
export interface Question { id: string; text: string; options: { id: string; label: string }[]; multiple: boolean; allowText: boolean }
export interface PendingInput { id: string; kind: 'question' | 'approval'; prompt: string; questions: Question[]; accepted?: ('approve' | 'reject')[] }
export interface Media { id: string; type: 'image' | 'video'; url: string }
/** Contract the backend must return; it maps the fal AgentResponseView to this. */
export interface Task { id: string; conversationId: string; status: Status; phase: Phase; text: string; progress?: string; media: Media[]; pending: PendingInput[]; error?: string; stalled?: boolean }
export interface Answer { questionId: string; optionIds: string[]; text?: string }
export type Reply = { answers: Answer[] } | { decision: 'approve' | 'reject' }
export interface Message { id: string; prompt: string; mode: Mode; attachment?: Attachment; artifactId?: string; task?: Task; error?: string; reply?: { inputId: string; body: Reply } }
export interface Conversation { id: string; title: string; updatedAt: number; remoteId?: string; messages: Message[] }
