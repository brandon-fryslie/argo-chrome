# Argo CD Helper

A Chrome extension that adds quality-of-life improvements to the Argo CD UI, making it easier and faster to work with Kubernetes deployments.

## Features

### Auto-Delete Confirmation
Automatically fills in the confirmation text when deleting applications or resources, eliminating the need to manually type the application name.

### Quick Sync Shortcuts
Keyboard shortcut (Ctrl/Cmd + S) to quickly trigger sync operations without clicking through the UI.

### Auto-Refresh
Automatically refreshes application status every 30 seconds to keep you up-to-date with the latest deployment state.

### Highlight Out-of-Sync Apps
Visually emphasizes applications that are out of sync with a colored border and glow effect for easier identification.

### Compact View Mode
Reduces padding and spacing throughout the UI to display more information on screen at once.

### Copy Resource Names
Adds convenient copy buttons next to resource names, application names, and other text elements throughout the Argo CD UI. Click the clipboard icon to instantly copy names to your clipboard.

### Show Failing Resources
Automatically displays a panel at the bottom-right of the page showing all failing or degraded resources. Click on any resource in the panel to jump directly to its logs.

### Letter Navigation
Dynamically assigns letters (A-Z) to each resource in an application view. Simply press the corresponding letter key to instantly navigate to that resource. Perfect for keyboard-driven workflows.

### Custom Action Sequences
Define custom automation sequences for specific applications. For example, you can create a sequence for your "ignition" app that:
1. Deletes specific resources (e.g., pods, configmaps)
2. Waits for deletion to complete
3. Syncs the entire application

Trigger your custom sequences with **Ctrl/Cmd + Shift + X** while viewing any application. Configure sequences directly from the sidebar.

## Installation

### Chrome Web Store
_(Not yet published)_

### Manual Installation (Developer Mode)

1. Clone or download this repository to your local machine

2. Open Google Chrome and navigate to `chrome://extensions/`

3. Enable "Developer mode" using the toggle in the top-right corner

4. Click "Load unpacked"

5. Select the `argo-chrome` directory

6. The extension should now appear in your extensions list

7. Click the extension icon in your toolbar to open the sidebar and configure features

## Usage

1. Navigate to your Argo CD instance in Chrome

2. Click the Argo CD Helper extension icon to open the sidebar

3. The sidebar will automatically detect if you're on an Argo CD page

4. Toggle any features you want to enable:
   - **Auto-confirm deletions**: Auto-fills deletion confirmation dialogs
   - **Quick sync shortcuts**: Enables Ctrl/Cmd + S to sync
   - **Auto-refresh app status**: Refreshes status every 30 seconds
   - **Highlight out-of-sync apps**: Adds visual emphasis to out-of-sync applications
   - **Compact view mode**: Reduces UI spacing for more content
   - **Copy resource names**: Adds copy buttons to resource and app names
   - **Show failing resources**: Displays panel with failing resources
   - **Letter navigation**: Enables A-Z keyboard navigation for resources
   - **Custom action sequences**: Enables custom automation (Ctrl+Shift+X)

5. Settings are saved automatically and persist across browser sessions

### Configuring Custom Action Sequences

1. Enable "Custom action sequences" in the sidebar
2. The configuration panel will appear below
3. Enter the application name (e.g., "ignition")
4. Click "+ Add Action" to add steps to your sequence
5. Choose action type and fill in parameters:
   - **Delete Resource**: Specify resource name and optional kind
   - **Sync Application**: Triggers a full app sync
   - **Click Button**: Clicks a button by text
   - **Wait**: Pauses for specified milliseconds
6. Click "Save Sequence" to store your automation
7. Navigate to your app in Argo CD and press **Ctrl/Cmd + Shift + X** to execute

Example sequence for "ignition" app:
1. Delete Resource: "my-pod" (Pod)
2. Delete Resource: "my-config" (ConfigMap)
3. Wait: 2000ms
4. Sync Application

## Development

### File Structure
```
argo-chrome/
├── manifest.json          # Extension configuration
├── background.js          # Background service worker
├── content.js            # Content script (runs on pages)
├── sidebar.html          # Sidebar UI
├── sidebar.js            # Sidebar logic
├── sidebar.css           # Sidebar styling
├── icons/                # Extension icons
└── README.md            # This file
```

### Making Changes

1. Edit the relevant files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the Argo CD Helper extension card
4. Reload any Argo CD tabs to see changes

## Privacy

This extension:
- Runs only on pages you visit
- Stores settings locally in Chrome's sync storage
- Does not collect or transmit any data
- Does not make external network requests
- Is completely open source

## Compatibility

- Chrome/Chromium 88+
- Argo CD 2.0+

## Contributing

Contributions are welcome! Feel free to:
- Report bugs
- Suggest new features
- Submit pull requests

## License

MIT License - feel free to use and modify as needed

## Keyboard Shortcuts

- **Ctrl/Cmd + S**: Quick sync (when enabled)
- **Ctrl/Cmd + Shift + X**: Execute custom action sequence for current app
- **A-Z**: Navigate to resources (when letter navigation is enabled)

## Future Features (Ideas)

- Bulk operations (sync/delete multiple apps at once)
- Custom filters and saved searches
- Application health notifications
- Resource usage metrics overlay
- Diff viewer enhancements
- Favorite/pinned applications
- Custom color schemes for sync status
- Import/export custom action sequences
- Conditional actions based on resource state
