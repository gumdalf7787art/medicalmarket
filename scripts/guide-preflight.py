"""Read-only local validation for new Medical Market guide payloads."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit


def validate(doc):
    if not isinstance(doc, dict):
        raise ValueError("JSON 객체가 필요합니다.")
    for key, limit in [('productId',100), ('title',200), ('summary',500), ('body',60000), ('slug',120)]:
        value=doc.get(key)
        if not isinstance(value,str) or not value.strip() or len(value)>limit:
            raise ValueError(f"{key} 입력값을 확인하세요. 최대 {limit}자")
    if type(doc.get("revision")) is not int or doc["revision"]!=0:
        raise ValueError("신규 원고 revision은 0입니다.")
    slug=doc['slug']
    if (not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)+',slug) or slug.startswith('mm-item-')
            or re.search(r'(?:^|-)[a-f0-9]{16,}(?:-|$)',slug)
            or re.search(r'[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}',slug)):
        raise ValueError("모델과 주제가 드러나는 영문 소문자·숫자·하이픈 주소를 지정하세요.")
    images=doc.get("images")
    if not isinstance(images,list) or not 2<=len(images)<=4 or not all(isinstance(x,str) and x.strip() for x in images) or len(set(images))!=len(images):
        raise ValueError("서로 다른 등록 사진 2~4장을 선택하세요.")
    for line in doc['body'].splitlines():
        if line.startswith('참고 자료:'):
            source=re.fullmatch(r'참고 자료: ([^\n]{1,160}) \| (https://[^\s<>"]+)',line)
            url=urlsplit(source[2]) if source else None
            if not url or not url.hostname or url.username or url.password:
                raise ValueError("참고 자료의 문서명과 공개 HTTPS 주소를 확인하세요.")


if __name__ == '__main__':
    if len(sys.argv)!=2:
        sys.exit("python3 scripts/guide-preflight.py drafts/파일명.json")
    try:
        data=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
        validate(data)
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
    print("로컬 형식 검사 통과 /guide/"+data["slug"])
    print("공개 전 사진, 중복, 사양 근거, 승인 여부를 별도로 확인하세요.")
