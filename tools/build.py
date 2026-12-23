import json,glob,os,re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def load(folder):
    D={}
    for g in range(6,13):
        k=None
        for l in open(f'{folder}/{g}.txt',encoding='utf8'):
            l=l.strip()
            if l.startswith('#'): k=l[1:]; D[k]=[]
            elif l: D[k].append(l)
    return D
for folder,out,name,note in [('cau-hoi','questions.js','BUILTIN','Bộ câu hỏi có sẵn trong cuộc đua'),('on-tap','practice.js','PRACTICE','Ngân hàng ôn tập để kiếm tiền: 1 nhận biết, 2 hiểu, 3 vận dụng')]:
    D=load(folder)
    open('docs/'+out,'w',encoding='utf8').write('/* '+note+'. Mỗi dòng: câu hỏi|đáp án đúng|sai|sai|sai|giải thích */\nwindow.'+name+' = '+json.dumps({k:'\n'.join(v) for k,v in D.items()},ensure_ascii=False,indent=0)+';\n')
    print({k:len(v) for k,v in D.items()}, sum(map(len,D.values())))
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.worksheet.datavalidation import DataValidation
def mau(col, levels, rows, guide, out):
  w=Workbook(); s=w.active; s.title='CauHoi'
  H=['Lớp',col,'Câu hỏi','A','B','C','D','Đáp án','Giải thích']; s.append(H)
  for r in rows: s.append(r)
  for c,wd in zip('ABCDEFGHI',[8,13,60,20,20,20,20,10,48]): s.column_dimensions[c].width=wd
  for c in s[1]: c.font=Font(bold=True,color='FFFFFF'); c.fill=PatternFill('solid',fgColor='B01822')
  for row in s.iter_rows(min_row=2,max_row=500,max_col=9):
      for c in row: c.alignment=Alignment(wrap_text=True,vertical='top'); 
      for c in row[2:7]: c.number_format='@'
  s.freeze_panes='A2'
  for rng,f,t in [('A2:A2000','"6,7,8,9,10,11,12"','Chọn lớp từ 6 đến 12'),('B2:B2000','"'+levels+'"','Chọn đúng '+col.lower()),('H2:H2000','"A,B,C,D"','Chọn A, B, C hoặc D')]:
      d=DataValidation(type='list',formula1=f,allow_blank=True,showErrorMessage=True,errorTitle='Chưa đúng',error=t); s.add_data_validation(d); d.add(rng)
  h=w.create_sheet('HuongDan'); h.column_dimensions['A'].width=100
  for l in guide: h.append([l])
  h['A1'].font=Font(bold=True)
  for r in h['A']: r.alignment=Alignment(wrap_text=True)
  w.save(out)
mau('Vòng','Sơ loại,Bán kết,Chung kết',[[10,'Sơ loại','My mother usually ____ the cooking in my family.','do','does','is doing','did','B','Usually: hiện tại đơn, chủ ngữ số ít.'],
   [10,'Bán kết','We should show our ____ to our parents for all they do.','grateful','gratefully','gratitude','ungrateful','C','Sau tính từ sở hữu cần danh từ.'],
   [10,'Chung kết','The little girl ____ the show with her amazing voice.','stole','robbed','took','caught','A','Steal the show: chiếm trọn sự chú ý.']],
 ['Cách điền','Mỗi dòng ở trang CauHoi là một câu trắc nghiệm có 4 phương án. Xóa ba dòng ví dụ trước khi điền.','Lớp: số từ 6 đến 12.','Vòng: Sơ loại (nhận biết), Bán kết (thông hiểu) hoặc Chung kết (vận dụng).','Câu hỏi: dùng ____ cho chỗ trống.','Đáp án: ghi chữ A, B, C hoặc D. Game tự xáo thứ tự phương án khi học sinh chơi.','Giải thích: không bắt buộc. Học sinh thấy phần này sau khi trả lời.','Mỗi lớp cần ít nhất 10 câu sơ loại, 10 câu bán kết và 15 câu chung kết nếu thầy chọn Thay thế.'],'docs/mau-cau-hoi.xlsx')
mau('Mức','Nhận biết,Hiểu,Vận dụng',[[10,'Nhận biết','I enjoy ____ to podcasts.','listen','listening','to listen','listened','B','Enjoy + V-ing.'],
 [10,'Hiểu','Instead of throwing old clothes away, you can ____ them.','refuse','remove','reuse','return to','C','Reuse: dùng lại.'],
 [10,'Vận dụng','If I ____ you, I would choose an eco-friendly hotel.','were','am','had been','will be','A','If I were you: lời khuyên.']],
 ['Cách điền','Đây là file mẫu cho ngân hàng ôn tập, phần học sinh làm để kiếm tiền mua bò. Xóa ba dòng ví dụ trước khi điền.','Lớp: số từ 6 đến 12.','Mức: Nhận biết (10$), Hiểu (20$) hoặc Vận dụng (50$).','Câu hỏi: dùng ____ cho chỗ trống. Nên khác với câu trong cuộc đua.','Đáp án: ghi chữ A, B, C hoặc D. Game tự xáo thứ tự phương án khi học sinh chơi.','Giải thích: không bắt buộc. Học sinh thấy phần này sau khi trả lời.','Mỗi khối nên có 200 câu: 100 nhận biết, 50 hiểu, 50 vận dụng. Khi chọn Thay thế, cần ít nhất 10 câu nhận biết, 5 câu hiểu và 5 câu vận dụng.'],'docs/mau-on-tap.xlsx')
