// Bluesky (bsky.app) の各投稿のアクション欄に登録ボタンを付ける。
// DOM からは投稿の URL (handle と rkey) だけを読み、表示名・本文・画像は
// 公開 API (public.api.bsky.app) からバックグラウンド経由で取る。

(() => {
	const {send, observe, hasButton, createButton, openDialog} =
		globalThis.rtaFanArt;

	const POST_PATH = /^\/profile\/([^/]+)\/post\/([^/?#]+)/;
	const CONTAINER_SELECTOR =
		'[data-testid^="feedItem-by-"], [data-testid^="postThreadItem-by-"]';

	// 投稿自身へのリンク (投稿日時の表示)。本文中のリンクやリンクカードが別の投稿を
	// 指していることがあるので、日時のツールチップが付いたリンクだけを見る。
	const PERMALINK_SELECTOR = 'a[data-tooltip][href*="/post/"]';

	const parsePostPath = (path) => {
		const match = POST_PATH.exec(path);
		return match && {actor: decodeURIComponent(match[1]), rkey: match[2]};
	};

	// いいねボタンから、投稿全体を囲む要素を探す。
	const findContainer = (likeButton) => {
		const container = likeButton.closest(CONTAINER_SELECTOR);
		if (container) {
			return container;
		}
		// 検索結果などの投稿には data-testid が無く、投稿全体が role="link" になっている。
		const link = likeButton.closest('[role="link"]');
		return link?.querySelector(PERMALINK_SELECTOR) ? link : null;
	};

	// 投稿の要素から {actor, rkey} を探す。actor は handle か DID。
	const findPostRef = (container) => {
		const permalink = container.querySelector(PERMALINK_SELECTOR);
		if (permalink) {
			return parsePostPath(permalink.getAttribute("href"));
		}
		// スレッド表示の親投稿には自分へのリンクが無いので、ページの URL を使う。
		const testId = container.getAttribute("data-testid") ?? "";
		if (testId.startsWith("postThreadItem-by-")) {
			return parsePostPath(location.pathname);
		}
		return null;
	};

	const load = async (container) => {
		const ref = findPostRef(container);
		if (!ref) {
			throw new Error("投稿の URL が見つかりません");
		}
		const result = await send({type: "bsky:getPost", ...ref});
		if (!result?.ok) {
			throw new Error(result?.message ?? "不明なエラー");
		}
		return {service: "bluesky", ...result.post};
	};

	// 登録済みかどうかの表示用に、画面に出ている投稿の画像URLを集める。
	// 表示はサムネイル (feed_thumbnail) だが、登録するフルサイズの URL とは
	// 同じ画像 ID なので、そのまま比べられる。アイコン (avatar) は除く。
	const imageUrls = (container) =>
		[...container.querySelectorAll('img[src*="cdn.bsky.app/img/feed_"]')].map(
			(img) => img.src,
		);

	// いいねボタンから親をたどって、返信ボタンも含む要素 (アクション欄) を探す。
	const findActionRow = (likeButton, container) => {
		let element = likeButton.parentElement;
		while (element && element !== container) {
			if (element.querySelector('[data-testid="replyBtn"]')) {
				return element;
			}
			element = element.parentElement;
		}
		return null;
	};

	const attach = () => {
		for (const likeButton of document.querySelectorAll(
			'[data-testid="likeBtn"]',
		)) {
			const container = findContainer(likeButton);
			if (!container) {
				continue;
			}
			const row = findActionRow(likeButton, container);
			if (!row || hasButton(row)) {
				continue;
			}
			row.append(
				createButton(
					() => openDialog(() => load(container)),
					() => imageUrls(container),
				),
			);
		}
	};

	observe(attach);
})();
