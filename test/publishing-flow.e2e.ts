import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import 'dotenv/config';
import { Pool } from 'pg';

const apiBase = process.env['E2E_API_URL'] ?? 'http://localhost:3000/api';
const frontendBase = process.env['E2E_FRONTEND_URL'] ?? 'http://localhost:4200';
const ownerEmail = process.env['LOCAL_ADMIN_EMAIL'];
const ownerPassword = process.env['LOCAL_ADMIN_PASSWORD'];
const connectionString = process.env['DATABASE_URL'];

function assertLocalUrl(value: string): void {
  const hostname = new URL(value).hostname;
  assert.ok(
    ['localhost', '127.0.0.1', '::1'].includes(hostname),
    'End-to-end tests may only target localhost.',
  );
}

function sessionCookie(response: Response): string {
  const value = response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith('falas_session='));
  assert.ok(value, 'Login must create the HTTP-only session cookie.');
  return value.split(';', 1)[0];
}

async function json<T>(response: Response): Promise<T> {
  const text = await response.text();
  assert.ok(
    response.headers.get('content-type')?.includes('application/json'),
    `Expected JSON response, got ${response.status}: ${text}`,
  );
  return JSON.parse(text) as T;
}

async function request(
  path: string,
  options: RequestInit & { cookie?: string } = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.cookie) {
    headers.set('cookie', options.cookie);
  }
  const base = apiBase.endsWith('/') ? apiBase : `${apiBase}/`;
  return fetch(new URL(path.replace(/^\/+/, ''), base), {
    ...options,
    headers,
  });
}

test('admin, editor, media, article, analytics, and frontend proxy work end to end', async () => {
  assert.equal(
    process.env['NODE_ENV'],
    'development',
    'E2E flow tests may only run in the development environment.',
  );
  assertLocalUrl(apiBase);
  assertLocalUrl(frontendBase);
  assert.ok(ownerEmail, 'Set LOCAL_ADMIN_EMAIL in the local backend .env.');
  assert.ok(
    ownerPassword,
    'Set LOCAL_ADMIN_PASSWORD in the local backend .env.',
  );
  assert.ok(connectionString, 'Set DATABASE_URL in the local backend .env.');

  const database = new Pool({ connectionString });
  let ownerCookie = '';
  let editorId = '';
  let editorCookie = '';
  const storyIds: string[] = [];
  let uploadedFilename = '';
  let sponsorLogoFilename = '';
  const temporaryEditorEmail = `e2e-${randomUUID()}@falas.local`;
  const temporaryEditorPassword = `${randomUUID()}Aa9!`;
  const storySubmissionEmail = `story-e2e-${randomUUID()}@falas.local`;
  const sponsorshipEmail = `sponsor-e2e-${randomUUID()}@falas.local`;
  const logoLessSponsorshipEmail = `sponsor-no-logo-${randomUUID()}@falas.local`;
  const trackedPagePath = `/e2e-${randomUUID()}`;
  let trackedStoryPath = '';

  try {
    const unauthenticatedStories = await request('/stories/admin');
    assert.equal(unauthenticatedStories.status, 401);

    const ownerLogin = await request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword }),
    });
    assert.ok(ownerLogin.ok, `Owner login failed: ${ownerLogin.status}`);
    ownerCookie = sessionCookie(ownerLogin);
    const ownerSession = await json<{
      admin: { role: string; sections: string[] };
    }>(await request('/auth/me', { cookie: ownerCookie }));
    assert.equal(ownerSession.admin.role, 'admin');

    const editorResponse = await request('/auth/editors', {
      method: 'POST',
      cookie: ownerCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: temporaryEditorEmail,
        password: temporaryEditorPassword,
        sections: ['Cultura'],
      }),
    });
    assert.equal(editorResponse.status, 201);
    const editor = await json<{ id: string; sections: string[] }>(
      editorResponse,
    );
    editorId = editor.id;
    assert.deepEqual(editor.sections, ['Cultura']);

    const editorLogin = await request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: temporaryEditorEmail,
        password: temporaryEditorPassword,
      }),
    });
    assert.ok(editorLogin.ok, `Editor login failed: ${editorLogin.status}`);
    editorCookie = sessionCookie(editorLogin);

    const editorSession = await json<{
      admin: { role: string; sections: string[] };
    }>(await request('/auth/me', { cookie: editorCookie }));
    assert.equal(editorSession.admin.role, 'editor');
    assert.deepEqual(editorSession.admin.sections, ['Cultura']);
    assert.equal(
      (await request('/submissions/stories', { cookie: editorCookie })).status,
      403,
      'Editors must not access the story submission inbox.',
    );
    assert.equal(
      (await request('/submissions/sponsorships', { cookie: editorCookie }))
        .status,
      403,
      'Editors must not access sponsorship inquiries.',
    );

    const storySubmissionResponse = await request('/submissions/stories', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Pessoa de teste',
        email: storySubmissionEmail,
        whatsapp: '11999998888',
        description: 'Uma história fictícia enviada pelo formulário público.',
        consent: true,
      }),
    });
    assert.equal(storySubmissionResponse.status, 201);
    assert.deepEqual(await json(storySubmissionResponse), { received: true });

    const storySubmissions = await json<
      { email: string; description: string }[]
    >(await request('/submissions/stories', { cookie: ownerCookie }));
    assert.ok(
      storySubmissions.some(
        (submission) =>
          submission.email === storySubmissionEmail &&
          submission.description.includes('história fictícia'),
      ),
    );
    assert.equal(
      (await request('/analytics/summary', { cookie: editorCookie })).status,
      403,
      'Editors must not see system-wide analytics.',
    );

    const editorStories = await json<{ category: string }[]>(
      await request('/stories/admin', { cookie: editorCookie }),
    );
    assert.ok(editorStories.length > 0);
    assert.ok(editorStories.every((story) => story.category === 'Cultura'));

    const forbiddenStory = await request('/stories/admin', {
      method: 'POST',
      cookie: editorCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        category: 'Cidade',
        headline: 'Tentativa fora da editoria',
        summary: 'Teste de autorização.',
        body: 'Este conteúdo não deve ser criado por este editor.',
        author: 'Editor de teste',
      }),
    });
    assert.equal(forbiddenStory.status, 403);

    const editorStoryResponse = await request('/stories/admin', {
      method: 'POST',
      cookie: editorCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        category: 'Cultura',
        headline: `Pauta de cultura ${randomUUID().slice(0, 8)}`,
        summary: 'Matéria fictícia criada por um editor de cultura.',
        body: 'Texto de teste salvo como rascunho.',
        author: 'Editora de teste',
      }),
    });
    assert.equal(editorStoryResponse.status, 201);
    const editorStory = await json<{ id: string }>(editorStoryResponse);
    storyIds.push(editorStory.id);

    const reassignedSections = await request(
      `/auth/editors/${editorId}/sections`,
      {
        method: 'PATCH',
        cookie: ownerCookie,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sections: ['Bem-estar'] }),
      },
    );
    assert.equal(reassignedSections.status, 200);
    const refreshedEditorStories = await json<{ category: string }[]>(
      await request('/stories/admin', { cookie: editorCookie }),
    );
    assert.ok(
      refreshedEditorStories.every((story) => story.category === 'Bem-estar'),
      'Section changes must take effect on existing sessions.',
    );

    const badImageForm = new FormData();
    badImageForm.set(
      'file',
      new Blob(['not an image'], { type: 'image/png' }),
      'invalid.png',
    );
    assert.equal(
      (
        await request('/media/upload', {
          method: 'POST',
          cookie: ownerCookie,
          body: badImageForm,
        })
      ).status,
      400,
      'The API must reject files that only claim to be images.',
    );

    const imageBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const sponsorshipForm = new FormData();
    sponsorshipForm.set('contactName', 'Contato de teste');
    sponsorshipForm.set('email', sponsorshipEmail);
    sponsorshipForm.set('whatsapp', '11999998888');
    sponsorshipForm.set('personType', 'company');
    sponsorshipForm.set('companyName', 'Marca de teste');
    sponsorshipForm.set(
      'companyDescription',
      'Uma empresa fictícia participante do teste.',
    );
    sponsorshipForm.set('subject', 'Patrocínio');
    sponsorshipForm.set(
      'description',
      'Gostaria de apoiar as histórias locais do portal.',
    );
    sponsorshipForm.set('consent', 'true');
    sponsorshipForm.set(
      'logo',
      new Blob([imageBytes], { type: 'image/png' }),
      'sponsor-logo.png',
    );
    const sponsorshipResponse = await request('/submissions/sponsorships', {
      method: 'POST',
      body: sponsorshipForm,
    });
    assert.equal(sponsorshipResponse.status, 201);
    assert.deepEqual(await json(sponsorshipResponse), { received: true });

    const logoLessForm = new FormData();
    logoLessForm.set('contactName', 'Pessoa patrocinadora');
    logoLessForm.set('email', logoLessSponsorshipEmail);
    logoLessForm.set('whatsapp', '11999998888');
    logoLessForm.set('personType', 'individual');
    logoLessForm.set('subject', 'Patrocínio');
    logoLessForm.set(
      'description',
      'Uma proposta individual sem imagem anexada.',
    );
    logoLessForm.set('consent', 'true');
    assert.equal(
      (
        await request('/submissions/sponsorships', {
          method: 'POST',
          body: logoLessForm,
        })
      ).status,
      201,
    );

    const sponsorshipInquiries = await json<
      {
        id: string;
        email: string;
        logo_url: string | null;
        is_active: boolean;
      }[]
    >(await request('/submissions/sponsorships', { cookie: ownerCookie }));
    const sponsorshipInquiry = sponsorshipInquiries.find(
      (inquiry) => inquiry.email === sponsorshipEmail,
    );
    assert.ok(sponsorshipInquiry);
    assert.equal(sponsorshipInquiry.is_active, false);
    assert.match(
      sponsorshipInquiry.logo_url ?? '',
      /^\/uploads\/[a-f0-9-]+\.png$/,
    );
    sponsorLogoFilename = sponsorshipInquiry.logo_url!.split('/').pop()!;
    const logoLessInquiry = sponsorshipInquiries.find(
      (inquiry) => inquiry.email === logoLessSponsorshipEmail,
    );
    assert.ok(logoLessInquiry);
    assert.equal(
      (
        await request(
          `/submissions/sponsorships/${logoLessInquiry.id}/active`,
          {
            method: 'PATCH',
            cookie: ownerCookie,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ isActive: true }),
          },
        )
      ).status,
      400,
      'A sponsor without a logo must not be activated.',
    );

    const initialPartners = await json<{ id: string }[]>(
      await request('/partners'),
    );
    assert.ok(
      !initialPartners.some((partner) => partner.id === sponsorshipInquiry.id),
    );
    const activated = await request(
      `/submissions/sponsorships/${sponsorshipInquiry.id}/active`,
      {
        method: 'PATCH',
        cookie: ownerCookie,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: true }),
      },
    );
    assert.deepEqual(await json(activated), {
      id: sponsorshipInquiry.id,
      isActive: true,
    });
    const activePartners = await json<{ id: string; name: string }[]>(
      await request('/partners'),
    );
    assert.ok(
      activePartners.some(
        (partner) =>
          partner.id === sponsorshipInquiry.id &&
          partner.name === 'Marca de teste',
      ),
    );

    const deactivatedSponsor = await request(
      `/submissions/sponsorships/${sponsorshipInquiry.id}/active`,
      {
        method: 'PATCH',
        cookie: ownerCookie,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: false }),
      },
    );
    assert.equal(deactivatedSponsor.status, 200);
    const inactivePartners = await json<{ id: string }[]>(
      await request('/partners'),
    );
    assert.ok(
      !inactivePartners.some((partner) => partner.id === sponsorshipInquiry.id),
    );
    assert.equal(
      (
        await request(`/media/${sponsorLogoFilename}`, {
          method: 'DELETE',
          cookie: ownerCookie,
        })
      ).status,
      409,
      'A logo referenced by a sponsor inquiry must not be deleted.',
    );

    const imageForm = new FormData();
    imageForm.set(
      'file',
      new Blob([imageBytes], { type: 'image/png' }),
      'test-image.png',
    );
    const uploadResponse = await request('/media/upload', {
      method: 'POST',
      cookie: ownerCookie,
      body: imageForm,
    });
    assert.equal(uploadResponse.status, 201);
    const uploaded = await json<{ url: string }>(uploadResponse);
    assert.match(uploaded.url, /^\/uploads\/[a-f0-9-]+\.png$/);
    uploadedFilename = uploaded.url.split('/').pop()!;

    const headline = `História E2E São João ${randomUUID().slice(0, 8)}`;
    const storyResponse = await request('/stories/admin', {
      method: 'POST',
      cookie: ownerCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        category: 'Cidade',
        headline,
        summary: 'Resumo fictício criado no teste integrado.',
        body: 'Primeiro parágrafo da matéria de ponta a ponta.\n\nSegundo parágrafo com conteúdo editorial.',
        author: 'Equipe de teste',
        imageUrl: uploaded.url,
        imageAlt: 'Imagem de teste do artigo',
      }),
    });
    assert.equal(storyResponse.status, 201);
    let story = await json<{
      id: string;
      slug: string;
      published: boolean;
      imageUrl: string;
    }>(storyResponse);
    storyIds.push(story.id);
    assert.match(story.slug, /^historia-e2e-sao-joao-/);
    assert.equal(story.published, false);
    assert.equal(story.imageUrl, uploaded.url);

    const updatedStoryResponse = await request(`/stories/admin/${story.id}`, {
      method: 'PATCH',
      cookie: ownerCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        category: 'Cidade',
        headline: `${headline} Editada`,
        summary: 'Resumo atualizado no teste integrado.',
        body: 'Primeiro parágrafo da matéria de ponta a ponta.\n\nSegundo parágrafo com conteúdo editorial atualizado.',
        author: 'Equipe editorial',
        imageUrl: uploaded.url,
        imageAlt: 'Imagem atualizada do artigo',
      }),
    });
    assert.equal(updatedStoryResponse.status, 200);
    story = await json(updatedStoryResponse);
    assert.match(story.slug, /-editada$/);

    assert.equal(
      (
        await request(`/stories/${story.slug}`, {
          cookie: ownerCookie,
        })
      ).status,
      404,
      'Draft stories must stay hidden from public routes.',
    );
    assert.equal(
      (
        await request(`/stories/admin/${story.id}/published`, {
          method: 'PATCH',
          cookie: editorCookie,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ published: true }),
        })
      ).status,
      403,
      'Editors must not publish stories outside their assigned sections.',
    );

    const publishResponse = await request(
      `/stories/admin/${story.id}/published`,
      {
        method: 'PATCH',
        cookie: ownerCookie,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ published: true }),
      },
    );
    assert.equal(publishResponse.status, 200);

    const publicStory = await json<{
      slug: string;
      body: string;
      imageUrl: string;
      published: boolean;
    }>(await request(`/stories/${story.slug}`));
    assert.equal(publicStory.slug, story.slug);
    assert.equal(publicStory.published, true);
    assert.match(publicStory.body, /Segundo parágrafo/);
    assert.equal(publicStory.imageUrl, uploaded.url);
    trackedStoryPath = `/noticias/${story.slug}`;
    assert.equal(
      (
        await request(`/media/${uploadedFilename}`, {
          method: 'DELETE',
          cookie: ownerCookie,
        })
      ).status,
      409,
      'Images used by a story must not be deleted.',
    );

    const directImage = await fetch(new URL(uploaded.url, apiBase));
    assert.equal(directImage.status, 200);
    assert.match(directImage.headers.get('content-type') ?? '', /image\/png/);
    const proxiedImage = await fetch(new URL(uploaded.url, frontendBase));
    assert.equal(proxiedImage.status, 200);

    const trackedPage = await request('/analytics/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ eventType: 'page_view', path: trackedPagePath }),
    });
    assert.equal(trackedPage.status, 201);
    const trackedStory = await request('/analytics/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        eventType: 'story_view',
        path: trackedStoryPath,
        slug: story.slug,
      }),
    });
    assert.equal(trackedStory.status, 201);
    const trackedEvents = await database.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM analytics_events WHERE path = ANY($1::text[])',
      [[trackedPagePath, trackedStoryPath]],
    );
    assert.equal(trackedEvents.rows[0]?.count, '2');
    const trackedStoryViews = await database.query<{ count: string }>(
      `SELECT count(*)::text AS count
       FROM analytics_events
       WHERE story_id = $1 AND event_type = 'story_view'`,
      [story.id],
    );
    assert.equal(trackedStoryViews.rows[0]?.count, '1');

    const frontendArticle = await fetch(
      new URL(`/noticias/${story.slug}`, frontendBase),
    );
    assert.equal(frontendArticle.status, 200);
    assert.match(await frontendArticle.text(), /app-root/);

    const summary = await json<{
      pageViews: number;
      storyViews: number;
      topStories: { slug: string }[];
    }>(await request('/analytics/summary', { cookie: ownerCookie }));
    assert.ok(summary.pageViews >= 1);
    assert.ok(summary.storyViews >= 4);

    const deactivated = await request(`/auth/editors/${editorId}/active`, {
      method: 'PATCH',
      cookie: ownerCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(deactivated.status, 200);
    assert.equal(
      (await request('/auth/me', { cookie: editorCookie })).status,
      401,
      'Suspending an editor must invalidate their existing session.',
    );

    const logout = await request('/auth/logout', {
      method: 'POST',
      cookie: ownerCookie,
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(logout.status, 201);
  } finally {
    await database.query(
      'DELETE FROM analytics_events WHERE path = ANY($1::text[])',
      [[trackedPagePath, trackedStoryPath].filter(Boolean)],
    );
    if (storyIds.length) {
      await database.query('DELETE FROM stories WHERE id = ANY($1::uuid[])', [
        storyIds,
      ]);
    }
    if (editorId) {
      await database.query('DELETE FROM admin_users WHERE id = $1', [editorId]);
    }
    await database.query('DELETE FROM story_submissions WHERE email = $1', [
      storySubmissionEmail,
    ]);
    await database.query(
      'DELETE FROM sponsorship_inquiries WHERE email = ANY($1::text[])',
      [[sponsorshipEmail, logoLessSponsorshipEmail]],
    );
    if (sponsorLogoFilename && ownerCookie) {
      const deleteSponsorLogo = await request(`/media/${sponsorLogoFilename}`, {
        method: 'DELETE',
        cookie: ownerCookie,
      });
      assert.equal(deleteSponsorLogo.status, 200);
    }
    if (uploadedFilename && ownerCookie) {
      const deleteImage = await request(`/media/${uploadedFilename}`, {
        method: 'DELETE',
        cookie: ownerCookie,
      });
      assert.equal(deleteImage.status, 200);
    }
    await database.end();
  }
});
