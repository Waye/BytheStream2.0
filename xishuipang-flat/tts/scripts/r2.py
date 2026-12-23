"""Validate approved audio. --upload is the only mode that contacts Cloudflare."""
import argparse, json, os, re, sys
from pathlib import Path
from stream_index import digest, probe, save

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--review',type=Path,default=Path('review'))
    p.add_argument('--prefix',required=True)
    p.add_argument('--upload',action='store_true')
    a=p.parse_args()
    if not re.fullmatch(r'[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*',a.prefix):
        p.error('Use an immutable path like reader-v1')
    records=json.loads((a.review/'state.json').read_text(encoding='utf8'))
    out={'prefix':a.prefix,'done':{},'failed':{}}
    for key,r in records['done'].items():
        if r.get('approved') is not True or key in records.get('failed',{}):
            continue
        if not re.fullmatch(r'\d+:[A-Za-z0-9_-]+_s',key):
            p.error('Invalid article ID')
        rel='volume_%s/%s.mp3'%tuple(key.split(':'))
        f=a.review/rel
        if r['path']!=rel or not f.resolve().is_relative_to(a.review.resolve()) or f.is_symlink():
            p.error('Invalid path')
        if f.stat().st_size!=r['file_size'] or digest(f.read_bytes())!=r['sha256'] or abs(probe(f)-r['duration_seconds'])>.25:
            p.error('File changed. Review again: '+key)
        out['done'][key]={k:r[k] for k in ['approved','path','title','duration_seconds','file_size','language',
                                             'completed_at','sha256','text_sha256']}
        print('MP3',a.prefix+'/'+rel,r['file_size'])
    if not out['done']:
        p.error('No approved MP3 files')
    if a.upload:
        import boto3
        from botocore.exceptions import ClientError
        account=os.environ['R2_ACCOUNT_ID']
        if not re.fullmatch('[a-f0-9]{32}',account):
            p.error('Invalid account ID')
        bucket=os.environ['R2_BUCKET']
        client=boto3.client('s3',region_name='auto',endpoint_url='https://'+account+'.r2.cloudflarestorage.com',
            aws_access_key_id=os.environ['R2_ACCESS_KEY_ID'],aws_secret_access_key=os.environ['R2_SECRET_ACCESS_KEY'])
        for r in out['done'].values():
            args={'Bucket':bucket,'Key':a.prefix+'/'+r['path']}
            with (a.review/r['path']).open('rb') as f:
                try:
                    client.put_object(**args,Body=f,IfNoneMatch='*',ContentType='audio/mpeg',
                        CacheControl='public, max-age=31536000, immutable',Metadata={'sha256':r['sha256']})
                except ClientError as e:
                    if e.response['ResponseMetadata']['HTTPStatusCode']!=412:
                        raise
            meta=client.head_object(**args)
            if meta['ContentLength']!=r['file_size'] or meta['Metadata'].get('sha256')!=r['sha256']:
                sys.exit('Remote object differs. Choose a new version prefix.')
        save(a.review/'published.json',out)
        print('Uploaded and checked. Manifest saved locally.')
    else:
        save(a.review/'plan.json',out)
        print('Dry run only. No network access.')

if __name__=='__main__':
    main()
