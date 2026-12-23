import json,glob,os,re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D={}
for g in range(6,13):
    k=None
    for l in open(f'cau-hoi/{g}.txt',encoding='utf8'):
        l=l.strip()
        if l.startswith('#'): k=l[1:]; D[k]=[]
        elif l: D[k].append(l)
open('docs/questions.js','w',encoding='utf8').write('/* Bộ câu hỏi có sẵn: câu hỏi|đáp án đúng|sai|sai|sai|giải thích */\nwindow.BUILTIN = '+json.dumps({k:'\n'.join(v) for k,v in D.items()},ensure_ascii=False,indent=0)+';\n')
print({k:len(v) for k,v in D.items()}, sum(map(len,D.values())))
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.worksheet.datavalidation import DataValidation
w=Workbook(); s=w.active; s.title='CauHoi'
H=['Lớp','Vòng','Câu hỏi','A','B','C','D','Đáp án','Giải thích']; s.append(H)
for r in [[10,'Sơ loại','My mother usually ____ the cooking in my family.','do','does','is doing','did','B','Usually: hiện tại đơn, chủ ngữ số ít.'],
 [10,'Bán kết','We should show our ____ to our parents for all they do.','grateful','gratefully','gratitude','ungrateful','C','Sau tính từ sở hữu cần danh từ.'],
 [10,'Chung kết','The little girl ____ the show with her amazing voice.','stole','robbed','took','caught','A','Steal the show: chiếm trọn sự chú ý.']]: s.append(r)
for c,wd in zip('ABCDEFGHI',[8,13,60,20,20,20,20,10,48]): s.column_dimensions[c].width=wd
for c in s[1]: c.font=Font(bold=True,color='FFFFFF'); c.fill=PatternFill('solid',fgColor='B01822')
for row in s.iter_rows(min_row=2,max_row=500,max_col=9):
    for c in row: c.alignment=Alignment(wrap_text=True,vertical='top'); 
    for c in row[2:7]: c.number_format='@'
s.freeze_panes='A2'
for rng,f,t in [('A2:A2000','"6,7,8,9,10,11,12"','Chọn lớp từ 6 đến 12'),('B2:B2000','"Sơ loại,Bán kết,Chung kết"','Chọn đúng tên vòng'),('H2:H2000','"A,B,C,D"','Chọn A, B, C hoặc D')]:
    d=DataValidation(type='list',formula1=f,allow_blank=True,showErrorMessage=True,errorTitle='Chưa đúng',error=t); s.add_data_validation(d); d.add(rng)
h=w.create_sheet('HuongDan'); h.column_dimensions['A'].width=100
for l in ['Cách điền','Mỗi dòng ở trang CauHoi là một câu trắc nghiệm có 4 phương án. Xóa ba dòng ví dụ trước khi điền.','Lớp: số từ 6 đến 12.','Vòng: Sơ loại (nhận biết), Bán kết (thông hiểu) hoặc Chung kết (vận dụng).','Câu hỏi: dùng ____ cho chỗ trống.','Đáp án: ghi chữ A, B, C hoặc D. Game tự xáo thứ tự phương án khi học sinh chơi.','Giải thích: không bắt buộc. Học sinh thấy phần này sau khi trả lời.','Mỗi lớp cần ít nhất 10 câu sơ loại, 10 câu bán kết và 15 câu chung kết nếu thầy chọn Thay thế.']: h.append([l])
h['A1'].font=Font(bold=True)
for r in h['A']: r.alignment=Alignment(wrap_text=True)
w.save('docs/mau-cau-hoi.xlsx')
