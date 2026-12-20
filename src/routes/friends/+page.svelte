<script lang="ts">
	import ConnectionRequestsPanel from '$lib/components/friends/ConnectionRequestsPanel.svelte';
	import ConnectQrModal from '$lib/components/friends/ConnectQrModal.svelte';
	import FriendsDirectoryList from '$lib/components/friends/FriendsDirectoryList.svelte';
	import FriendsFilterBar from '$lib/components/friends/FriendsFilterBar.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import { filterConnectionEntries, type FriendsFilterState } from '$lib/types/friends';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let qrOpen = $state(false);
	let filter = $state<FriendsFilterState>({
		query: '',
		group: 'all',
		onlineOnly: false,
		minElo: '',
		maxElo: ''
	});

	let filteredEntries = $derived(filterConnectionEntries(data.directory.entries, filter));
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title="Friends & Connections"
		subtitle={`${data.directory.onlineCount} online · ${data.directory.friendCount} friends`}
	/>

	<main class="mx-auto mt-6 max-w-5xl space-y-5">
		<div data-tour="friends-filters">
			<FriendsFilterBar bind:filter onOpenQr={() => (qrOpen = true)} />
		</div>

		<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
			<div data-tour="friends-connect">
				<ConnectionRequestsPanel
					prefillCode={data.prefillConnectCode}
					kidModeEnabled={data.user.kidModeEnabled}
					incomingRequests={data.directory.incomingRequests}
					outgoingRequests={data.directory.outgoingRequests}
					requestError={form?.requestError ?? null}
					requestMessage={form?.requestMessage ?? null}
				/>
			</div>

			<div data-tour="friends-list">
				<FriendsDirectoryList
					entries={filteredEntries}
					liveRooms={data.directory.liveRooms}
					kidModeEnabled={data.user.kidModeEnabled}
					directoryError={form?.directoryError ?? null}
					directoryMessage={form?.directoryMessage ?? null}
				/>
			</div>
		</div>
	</main>

	<ConnectQrModal
		open={qrOpen}
		connectCode={data.user.connectCode ?? ''}
		origin={data.origin}
		onClose={() => (qrOpen = false)}
	/>
</div>
