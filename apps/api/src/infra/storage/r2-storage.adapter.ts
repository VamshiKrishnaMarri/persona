import { Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type {
  CreateUploadUrlInput,
  PresignedUpload,
  StoragePort,
  StoredObject,
} from './storage.port';

export interface R2Config {
  readonly accountId?: string;
  readonly accessKeyId?: string;
  readonly secretAccessKey?: string;
  readonly bucket?: string;
  readonly endpoint?: string;
}

const DEFAULT_TTL_SECONDS = 300;

/**
 * Cloudflare R2 (S3-compatible) implementation of {@link StoragePort}.
 *
 * R2 credentials are optional until the Media slice, so the adapter constructs
 * successfully without them (the API boots) but throws a clear, actionable error
 * the first time a not-configured instance is actually used — fail-open at boot,
 * fail-loud at use.
 */
@Injectable()
export class R2StorageAdapter implements StoragePort {
  private readonly client: S3Client | null;
  private readonly bucket: string | null;

  constructor(cfg: R2Config) {
    const endpoint =
      cfg.endpoint ??
      (cfg.accountId ? `https://${cfg.accountId}.r2.cloudflarestorage.com` : undefined);

    if (cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket && endpoint) {
      this.client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
        forcePathStyle: true,
      });
      this.bucket = cfg.bucket;
    } else {
      this.client = null;
      this.bucket = null;
    }
  }

  /** True when R2 credentials are present and signing is possible. */
  get isConfigured(): boolean {
    return this.client !== null;
  }

  async createUploadUrl(input: CreateUploadUrlInput): Promise<PresignedUpload> {
    const { client, bucket } = this.ensureConfigured();
    const expiresIn = input.expiresInSeconds ?? DEFAULT_TTL_SECONDS;
    const url = await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: input.key, ContentType: input.contentType }),
      { expiresIn },
    );
    return {
      url,
      storageKey: input.key,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }

  async createDownloadUrl(key: string, expiresInSeconds = DEFAULT_TTL_SECONDS): Promise<string> {
    const { client, bucket } = this.ensureConfigured();
    return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  async getObject(key: string): Promise<Buffer | null> {
    const { client, bucket } = this.ensureConfigured();
    try {
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      return bytes === undefined ? null : Buffer.from(bytes);
    } catch (err: unknown) {
      const name = (err as { name?: string }).name;
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
        return null;
      }
      throw err;
    }
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const { client, bucket } = this.ensureConfigured();
    await client.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async head(key: string): Promise<StoredObject | null> {
    const { client, bucket } = this.ensureConfigured();
    try {
      const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return {
        contentLength: Number(res.ContentLength ?? 0),
        contentType: res.ContentType ?? null,
      };
    } catch (err: unknown) {
      const name = (err as { name?: string }).name;
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (name === 'NotFound' || name === 'NoSuchKey' || status === 404) {
        return null;
      }
      throw err;
    }
  }

  async delete(key: string): Promise<void> {
    const { client, bucket } = this.ensureConfigured();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  private ensureConfigured(): { client: S3Client; bucket: string } {
    if (this.client === null || this.bucket === null) {
      throw new Error(
        'R2 storage is not configured. Set R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, ' +
          'R2_BUCKET and R2_ENDPOINT (or R2_ACCOUNT_ID).',
      );
    }
    return { client: this.client, bucket: this.bucket };
  }
}
