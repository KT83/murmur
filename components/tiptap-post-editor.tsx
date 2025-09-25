"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import type { Extensions } from "@tiptap/react";
import { useQuery } from "@tanstack/react-query";
import { forwardRef, useImperativeHandle, useEffect, useCallback, useMemo } from "react";
import tippy, { Instance } from "tippy.js";
import { cn } from "@/lib/utils";
import type { SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";

interface Agent {
  id: number;
  name: string;
  agentId: string;
  prompt: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

interface Hashtag {
  id: number;
  name: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface TiptapPostEditorProps {
  content: string;
  onChange: (content: string) => void;
  placeholder?: string;
  className?: string;
  onSubmit?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
}

export interface TiptapPostEditorRef {
  focus: () => void;
  setContent: (content: string) => void;
  getTextLength: () => number;
  getCurrentContent: () => string;
}

// Types for suggestion components
interface SuggestionItem {
  id: string;
  label: string;
  char: string;
  displayName: string;
  description?: string;
}

interface CustomSuggestionProps {
  items: SuggestionItem[];
  command: (item: SuggestionItem) => void;
}

interface SuggestionComponent {
  element: HTMLElement;
  destroy: () => void;
  onKeyDown: (event: KeyboardEvent) => boolean;
  updateProps?: () => void;
}

// Create a simple suggestion component
function createSuggestionComponent() {
  return ({ items, command }: CustomSuggestionProps): SuggestionComponent => {
    let selectedIndex = 0;

    const selectItem = (index: number) => {
      const item = items[index];
      if (item) {
        command(item);
      }
    };

    const updateSelection = (newIndex: number) => {
      if (newIndex < 0) newIndex = items.length - 1;
      if (newIndex >= items.length) newIndex = 0;

      selectedIndex = newIndex;

      // Update visual selection
      const buttons = element.querySelectorAll('button');
      buttons.forEach((button, index) => {
        if (index === selectedIndex) {
          button.className = 'flex items-center gap-3 w-full px-3 py-2 text-left bg-blue-50 border-blue-200 border-b border-gray-100 last:border-b-0';
        } else {
          button.className = 'flex items-center gap-3 w-full px-3 py-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0';
        }
      });
    };

    const element = document.createElement('div');
    element.className = 'bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto min-w-[200px] z-50';

    if (items.length === 0) {
      element.innerHTML = '<div class="px-3 py-2 text-gray-500 text-sm">No results</div>';
    } else {
      element.innerHTML = items.map((item: SuggestionItem, index: number) =>
        `<button class="flex items-center gap-3 w-full px-3 py-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0" data-index="${index}">
          <span class="text-blue-600 font-medium">${item.char}${item.displayName}</span>
          ${item.description ? `<span class="text-xs text-gray-500 truncate">${item.description}</span>` : ''}
        </button>`
      ).join('');

      // Add click listeners
      element.querySelectorAll('button').forEach((button, index) => {
        button.addEventListener('click', () => selectItem(index));
      });

      // Set initial selection
      updateSelection(0);
    }

    return {
      element,
      destroy: () => {
        element.remove();
      },
      onKeyDown: (event: KeyboardEvent) => {
        if (items.length === 0) return false;

        switch (event.key) {
          case 'ArrowUp':
            event.preventDefault();
            updateSelection(selectedIndex - 1);
            return true;
          case 'ArrowDown':
            event.preventDefault();
            updateSelection(selectedIndex + 1);
            return true;
          case 'Enter':
            event.preventDefault();
            selectItem(selectedIndex);
            return true;
          case 'Escape':
            return false;
          default:
            return false;
        }
      }
    };
  };
}

export const TiptapPostEditor = forwardRef<TiptapPostEditorRef, TiptapPostEditorProps>(
  ({ content, onChange, placeholder = "What's happening?", className, onSubmit, onFocus, onBlur }, ref) => {
    // Fetch agents for @ mentions
    const { data: agents } = useQuery({
      queryKey: ["agents"],
      queryFn: async () => {
        const response = await fetch("/api/agents");
        if (!response.ok) {
          throw new Error("Failed to fetch agents");
        }
        return response.json() as Promise<Agent[]>;
      },
    });

    // Fetch hashtags for # mentions
    const { data: hashtags } = useQuery({
      queryKey: ["hashtags"],
      queryFn: async () => {
        const response = await fetch("/api/hashtags");
        if (!response.ok) {
          throw new Error("Failed to fetch hashtags");
        }
        return response.json() as Promise<Hashtag[]>;
      },
    });

    // Memoize onChange to prevent unnecessary re-renders
    const handleOnChange = useCallback((newContent: string) => {
      onChange(newContent);
    }, [onChange]);

    // Memoize onSubmit to prevent unnecessary re-renders
    const handleOnSubmit = useCallback(() => {
      onSubmit?.();
    }, [onSubmit]);

    // Memoize extensions to prevent unnecessary re-creation
    const extensions = useMemo(() => {
      const baseExtensions: Extensions = [
        StarterKit,
        Placeholder.configure({
          placeholder,
        }),
      ];

      if (agents) {
        baseExtensions.push(
          Mention.configure({
            HTMLAttributes: {
              class: 'mention mention-agent',
            },
            suggestion: {
              char: '@',
              items: ({ query }: { query: string }) => {
                return agents
                  .filter(agent =>
                    agent.agentId.toLowerCase().includes(query.toLowerCase()) ||
                    agent.name.toLowerCase().includes(query.toLowerCase())
                  )
                  .slice(0, 5)
                  .map(agent => ({
                    id: agent.agentId,
                    char: '@',
                    displayName: agent.agentId,
                    description: agent.name,
                    label: agent.agentId,
                  }));
              },
              render: () => {
                let component: SuggestionComponent | null = null;
                let popup: Instance | null = null;

                return {
                  onStart: (props: SuggestionProps) => {
                    const SuggestionComponent = createSuggestionComponent();
                    component = SuggestionComponent({
                      items: props.items as SuggestionItem[],
                      command: props.command as (item: SuggestionItem) => void,
                    });

                    if (!props.clientRect) return;

                    const rect = props.clientRect();
                    if (!rect) return;

                    popup = tippy(document.body, {
                      getReferenceClientRect: () => rect,
                      appendTo: () => document.body,
                      content: component.element,
                      showOnCreate: true,
                      interactive: true,
                      trigger: 'manual',
                      placement: 'bottom-start',
                    });
                  },

                  onUpdate(props: SuggestionProps) {
                    if (component && popup) {
                      const SuggestionComponent = createSuggestionComponent();
                      const newComponent = SuggestionComponent({
                        items: props.items as SuggestionItem[],
                        command: props.command as (item: SuggestionItem) => void,
                      });
                      popup.setContent(newComponent.element);
                      component.destroy();
                      component = newComponent;
                    }

                    if (props.clientRect) {
                      const rect = props.clientRect();
                      if (rect && popup) {
                        popup.setProps({
                          getReferenceClientRect: () => rect,
                        });
                      }
                    }
                  },

                  onKeyDown(props: SuggestionKeyDownProps) {
                    if (component?.onKeyDown) {
                      const handled = component.onKeyDown(props.event);
                      if (handled) return true;
                    }

                    if (props.event.key === 'Escape') {
                      popup?.hide();
                      return true;
                    }
                    return false;
                  },

                  onExit() {
                    popup?.destroy();
                    component?.destroy();
                  },
                };
              },
            }
          })
        );
      }

      if (hashtags) {
        baseExtensions.push(
          Mention.extend({
            name: 'hashtagMention',
          }).configure({
            HTMLAttributes: {
              class: 'mention mention-hashtag',
            },
            suggestion: {
              char: '#',
              items: ({ query }: { query: string }) => {
                return hashtags
                  .filter(hashtag =>
                    hashtag.name.toLowerCase().includes(query.toLowerCase())
                  )
                  .slice(0, 5)
                  .map(hashtag => ({
                    id: hashtag.name,
                    char: '#',
                    displayName: hashtag.name,
                    description: `${hashtag.usageCount} posts`,
                    label: hashtag.name,
                  }));
              },
              render: () => {
                let component: SuggestionComponent | null = null;
                let popup: Instance | null = null;

                return {
                  onStart: (props: SuggestionProps) => {
                    const SuggestionComponent = createSuggestionComponent();
                    component = SuggestionComponent({
                      items: props.items as SuggestionItem[],
                      command: props.command as (item: SuggestionItem) => void,
                    });

                    if (!props.clientRect) return;

                    const rect = props.clientRect();
                    if (!rect) return;

                    popup = tippy(document.body, {
                      getReferenceClientRect: () => rect,
                      appendTo: () => document.body,
                      content: component.element,
                      showOnCreate: true,
                      interactive: true,
                      trigger: 'manual',
                      placement: 'bottom-start',
                    });
                  },

                  onUpdate(props: SuggestionProps) {
                    if (component && popup) {
                      const SuggestionComponent = createSuggestionComponent();
                      const newComponent = SuggestionComponent({
                        items: props.items as SuggestionItem[],
                        command: props.command as (item: SuggestionItem) => void,
                      });
                      popup.setContent(newComponent.element);
                      component.destroy();
                      component = newComponent;
                    }

                    if (props.clientRect) {
                      const rect = props.clientRect();
                      if (rect && popup) {
                        popup.setProps({
                          getReferenceClientRect: () => rect,
                        });
                      }
                    }
                  },

                  onKeyDown(props: SuggestionKeyDownProps) {
                    if (component?.onKeyDown) {
                      const handled = component.onKeyDown(props.event);
                      if (handled) return true;
                    }

                    if (props.event.key === 'Escape') {
                      popup?.hide();
                      return true;
                    }
                    return false;
                  },

                  onExit() {
                    popup?.destroy();
                    component?.destroy();
                  },
                };
              },
            }
          })
        );
      }

      return baseExtensions;
    }, [agents, hashtags, placeholder]);

    // Memoize editor props to prevent unnecessary re-creation
    const editorProps = useMemo(() => ({
      attributes: {
        class: cn(
          "focus:outline-none min-h-[100px] p-3 text-sm leading-relaxed",
          className
        ),
      },
      handleKeyDown: (_view: { state: { selection: { $anchor: { pos: number } } } }, event: KeyboardEvent) => {
        // Handle Cmd+Enter (Mac) or Ctrl+Enter (Windows/Linux) for submission
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          if (handleOnSubmit) {
            handleOnSubmit();
          }
          return true;
        }
        return false;
      },
    }), [className, handleOnSubmit]);

    const editor = useEditor({
      extensions,
      content,
      immediatelyRender: false,
      onUpdate: ({ editor }) => {
        handleOnChange(editor.getHTML());
      },
      onFocus: () => {
        onFocus?.();
      },
      onBlur: () => {
        onBlur?.();
      },
      editorProps,
    }, [extensions, handleOnChange, onFocus, onBlur]);

    useImperativeHandle(ref, () => ({
      focus: () => {
        editor?.commands.focus();
      },
      setContent: (newContent: string) => {
        editor?.commands.setContent(newContent);
      },
      getTextLength: () => {
        return editor?.getText().length || 0;
      },
      getCurrentContent: () => {
        return editor?.getHTML() || "";
      },
    }));

    useEffect(() => {
      if (editor && content !== editor.getHTML()) {
        editor.commands.setContent(content);
      }
    }, [content, editor]);

    return (
      <div className="relative">
        <EditorContent editor={editor} />
        <style jsx>{`
          .mention {
            border-radius: 0.375rem;
            padding: 0.125rem 0.25rem;
            font-weight: 500;
          }
          .mention-agent {
            background-color: rgba(59, 130, 246, 0.1);
            color: rgb(59, 130, 246);
          }
          .mention-hashtag {
            background-color: rgba(16, 185, 129, 0.1);
            color: rgb(16, 185, 129);
          }
        `}</style>
      </div>
    );
  }
);

TiptapPostEditor.displayName = "TiptapPostEditor";