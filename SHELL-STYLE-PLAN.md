# DSH shell design plan

Reference: ChatGPT-inspired, native and restrained. Preserve DSH functionality.

1. Sidebar foundation (installed): native fonts, navigation row rhythm,
   rounded hover surfaces, focus states and reduced motion. Ship as removable
   `@local/dsh-shell-theme`, using verified shell selectors and existing theme colors.
2. Review the activated sidebar in light/dark and expanded/collapsed modes.
3. Composer surface and controls (installed), including multiline and attachment states.
4. Chat typography and message spacing (installed), preserving code and tool output.
5. Settings and known shell menus (installed).
6. Model/command pickers and feedback, sign-in, preset-help and model-onboarding dialogs (installed).
7. Border consistency refinement (installed): filled search/feedback/settings
   fields, no persistent composer stroke, preserve focus and validation states.
8. Shared menu/dialog primitives and permission controls (installed): verified
   frontend classes, softer surfaces, preserve warnings and compact menu modes.
9. Isolated light/dark consistency preview at 1280×720 and 390×844 (reviewed;
   see packages/shell-theme/QA.md). Live host behavior verification remains pending.

No replacement of packaged shell files. No broad overrides of artifact content.
Keep each pass reversible and review it before expanding the surface area.

## Sidebar layout phase

1. Slim icon rail (installed): Windows expanded desktop at widths >=900px,
   original panel buttons positioned by CSS anchors in a 56px rail. Workspaces,
   chat rows, header and footer keep their original components to the right.
   Preserve narrow/drawer/collapsed layouts and pin/unpin actions.
2. Review layout and navigation before reorganizing workspace/chat sections.
   Unified skin and coordinated outline icons: current refinement, with
   optional hover/press motion and reduced-motion support.
   Persistent rail on collapse, thin divider and bottom Settings/account controls:
   current correction. Keep real update/connection states, avoid fabricated data.
3. Pinned/workspaces/recents grouping, search/filter and independent chat-pane
   collapse are later bites, not part of the first rail pass.
   Independent collapse is now installed. Native workspace/search toolbar and
   row styling is the current pass. Separate Pinned/Recents require a dedicated
   data-backed adapter; native pins currently remain inside workspace groups.

4. Pinned section (current): native New chat wrapper slot, live workspace/session
   stores, native navigation/unpin, permission checks, error handling, saved
   section collapse and bounded scrolling. Keep native workspace groups intact.
5. Recents remains the next separate data-backed section.

Ready-made animated icons: official AnimateIcons React/Lucide package supplies
known sidebar tools and common controls, preserving the full supplied Calendar
Clock and Folder Plus. No browser animation test requested for this icon pass.
