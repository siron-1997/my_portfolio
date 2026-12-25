export default ({ env }) => ({
    upload: {
        config: {
            provider: 'strapi-provider-upload-supabase',
            providerOptions: {
                apiUrl: env('SUPABASE_URL'),
                // Server-only upload credential. Never include this key in admin or browser bundles.
                apiKey: env('SUPABASE_KEY'),
                bucket: env('SUPABASE_BUCKET'),
                directory: env('SUPABASE_DIRECTORY', ''),
            },
        },
    },
});
